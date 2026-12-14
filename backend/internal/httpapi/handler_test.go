package httpapi_test

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
)

func TestHealth(t *testing.T) {
	srv := httptest.NewServer(httpapi.NewHandler())
	t.Cleanup(srv.Close)

	resp, err := http.Get(srv.URL + "/api/health")
	if err != nil {
		t.Fatalf("GET /api/health: %v", err)
	}
	t.Cleanup(func() { _ = resp.Body.Close() })

	if resp.StatusCode != http.StatusOK {
		t.Fatalf("status = %d, want %d", resp.StatusCode, http.StatusOK)
	}
}
