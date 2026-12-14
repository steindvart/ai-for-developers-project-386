package httpapi_test

import (
	"net/http"
	"testing"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
)

func TestHealth(t *testing.T) {
	api := newTestAPI(t)

	got := decode[httpapi.Health](api.get("/api/health").requireStatus(http.StatusOK))

	if got.Status != "ok" {
		t.Errorf("status = %q, want ok", got.Status)
	}
}

func TestUnknownAPIPathAnswersProblem(t *testing.T) {
	api := newTestAPI(t)

	got := decode[httpapi.Problem](api.get("/api/no-such-endpoint").requireStatus(http.StatusNotFound))

	if got.Code != "not_found" {
		t.Errorf("code = %q, want not_found", got.Code)
	}
}
