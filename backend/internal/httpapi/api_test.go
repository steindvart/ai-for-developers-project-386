package httpapi_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"testing"
	"time"

	"github.com/getkin/kin-openapi/openapi3"
	"github.com/getkin/kin-openapi/openapi3filter"
	"github.com/getkin/kin-openapi/routers"
	"github.com/getkin/kin-openapi/routers/gorillamux"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/booking"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
	"github.com/steindvart/ai-for-developers-project-386/backend/internal/storage/sqlite"
)

// testNow is the fixed moment of every API test: Monday, 14 December 2026,
// 12:05 in Moscow.
var testNow = time.Date(2026, time.December, 14, 9, 5, 0, 0, time.UTC)

const testOwnerName = "Иван Калашников"

// fixedClock always answers the same moment.
type fixedClock time.Time

func (c fixedClock) Now() time.Time { return time.Time(c) }

// testAPI is the real HTTP handler over a fresh SQLite file. Every response it
// returns has already been validated against the OpenAPI document.
type testAPI struct {
	t      *testing.T
	server *httptest.Server
	store  *sqlite.Store
	spec   *openapi3.T
	router routers.Router
}

func newTestAPI(t *testing.T) *testAPI {
	t.Helper()
	ctx := context.Background()

	store, err := sqlite.Open(ctx, filepath.Join(t.TempDir(), "test.db"))
	if err != nil {
		t.Fatalf("open store: %v", err)
	}
	t.Cleanup(func() { _ = store.Close() })

	handler, err := httpapi.NewHandler(booking.NewService(store, fixedClock(testNow), booking.Owner{Name: testOwnerName}))
	if err != nil {
		t.Fatalf("new handler: %v", err)
	}
	server := httptest.NewServer(handler)
	t.Cleanup(server.Close)

	spec, err := httpapi.GetSpec()
	if err != nil {
		t.Fatalf("load spec: %v", err)
	}
	router, err := gorillamux.NewRouter(spec)
	if err != nil {
		t.Fatalf("spec router: %v", err)
	}

	return &testAPI{t: t, server: server, store: store, spec: spec, router: router}
}

// seedEventTypes stores event types directly, for tests that only read them.
func (a *testAPI) seedEventTypes(eventTypes ...booking.EventType) {
	a.t.Helper()
	for _, et := range eventTypes {
		if err := a.store.CreateEventType(context.Background(), et); err != nil {
			a.t.Fatalf("seed event type %q: %v", et.ID, err)
		}
	}
}

// seedBookings stores bookings directly, for tests that only read them.
func (a *testAPI) seedBookings(bookings ...booking.Booking) {
	a.t.Helper()
	for _, b := range bookings {
		if err := a.store.CreateBooking(context.Background(), b); err != nil {
			a.t.Fatalf("seed booking %q: %v", b.ID, err)
		}
	}
}

// get sends a GET request and checks the response against the contract.
func (a *testAPI) get(path string) *apiResponse {
	a.t.Helper()
	return a.send(http.MethodGet, path, nil)
}

// send sends body, when not nil, as JSON and checks the response against the contract.
func (a *testAPI) send(method, path string, body any) *apiResponse {
	a.t.Helper()
	var reader io.Reader
	if body != nil {
		payload, err := json.Marshal(body)
		if err != nil {
			a.t.Fatalf("encode request body: %v", err)
		}
		reader = bytes.NewReader(payload)
	}
	req, err := http.NewRequestWithContext(context.Background(), method, a.server.URL+path, reader)
	if err != nil {
		a.t.Fatalf("build request: %v", err)
	}
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	return a.do(req)
}

func (a *testAPI) do(req *http.Request) *apiResponse {
	a.t.Helper()
	resp, err := a.server.Client().Do(req)
	if err != nil {
		a.t.Fatalf("%s %s: %v", req.Method, req.URL.Path, err)
	}
	defer func() { _ = resp.Body.Close() }()
	body, err := io.ReadAll(resp.Body)
	if err != nil {
		a.t.Fatalf("read body: %v", err)
	}

	a.validate(req, resp, body)
	return &apiResponse{t: a.t, status: resp.StatusCode, body: body}
}

// validate fails the test when the response breaks the OpenAPI document.
// Responses to paths outside the document must still be a Problem.
func (a *testAPI) validate(req *http.Request, resp *http.Response, body []byte) {
	a.t.Helper()
	route, pathParams, err := a.router.FindRoute(req)
	if errors.Is(err, routers.ErrPathNotFound) || errors.Is(err, routers.ErrMethodNotAllowed) {
		a.validateProblem(resp, body)
		return
	}
	if err != nil {
		a.t.Fatalf("find route: %v", err)
	}

	input := &openapi3filter.ResponseValidationInput{
		RequestValidationInput: &openapi3filter.RequestValidationInput{
			Request:    req,
			PathParams: pathParams,
			Route:      route,
		},
		Status:  resp.StatusCode,
		Header:  resp.Header,
		Body:    io.NopCloser(bytes.NewReader(body)),
		Options: &openapi3filter.Options{IncludeResponseStatus: true},
	}
	if err := openapi3filter.ValidateResponse(context.Background(), input); err != nil {
		a.t.Fatalf("%s %s: response breaks the contract: %v\nbody: %s", req.Method, req.URL.Path, err, body)
	}
}

func (a *testAPI) validateProblem(resp *http.Response, body []byte) {
	a.t.Helper()
	if ct := resp.Header.Get("Content-Type"); ct != "application/problem+json" {
		a.t.Fatalf("Content-Type = %q, want application/problem+json", ct)
	}
	var value any
	if err := json.Unmarshal(body, &value); err != nil {
		a.t.Fatalf("problem body is not JSON: %v\nbody: %s", err, body)
	}
	if err := a.spec.Components.Schemas["Problem"].Value.VisitJSON(value); err != nil {
		a.t.Fatalf("body is not a Problem: %v\nbody: %s", err, body)
	}
}

type apiResponse struct {
	t      *testing.T
	status int
	body   []byte
}

func (r *apiResponse) requireStatus(want int) *apiResponse {
	r.t.Helper()
	if r.status != want {
		r.t.Fatalf("status = %d, want %d\nbody: %s", r.status, want, r.body)
	}
	return r
}

// decode unmarshals the body into a value of the generated API types.
func decode[T any](r *apiResponse) T {
	r.t.Helper()
	var v T
	if err := json.Unmarshal(r.body, &v); err != nil {
		r.t.Fatalf("decode %T: %v\nbody: %s", v, err, r.body)
	}
	return v
}
