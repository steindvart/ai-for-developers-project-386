package httpapi_test

import (
	"context"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"testing"

	"github.com/steindvart/ai-for-developers-project-386/backend/internal/httpapi"
)

const testIndexHTML = `<!doctype html><title>Запись на звонок</title><div id="root"></div>`

// newStaticTestAPI serves a frontend build written to a temporary directory.
func newStaticTestAPI(t *testing.T, files map[string]string) *testAPI {
	t.Helper()
	dir := t.TempDir()
	for name, content := range files {
		path := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(path), 0o750); err != nil {
			t.Fatalf("create %s: %v", filepath.Dir(path), err)
		}
		if err := os.WriteFile(path, []byte(content), 0o600); err != nil {
			t.Fatalf("write %s: %v", name, err)
		}
	}
	return newTestAPIServing(t, os.DirFS(dir))
}

// getPage fetches a non-API path; such responses are not part of the contract.
func (a *testAPI) getPage(path string) (status int, body string) {
	a.t.Helper()
	req, err := http.NewRequestWithContext(context.Background(), http.MethodGet, a.server.URL+path, nil)
	if err != nil {
		a.t.Fatalf("build request: %v", err)
	}
	resp, err := a.server.Client().Do(req)
	if err != nil {
		a.t.Fatalf("GET %s: %v", path, err)
	}
	defer func() { _ = resp.Body.Close() }()
	raw, err := io.ReadAll(resp.Body)
	if err != nil {
		a.t.Fatalf("GET %s: read body: %v", path, err)
	}
	return resp.StatusCode, string(raw)
}

func TestDeepLinkServesIndexHTML(t *testing.T) {
	api := newStaticTestAPI(t, map[string]string{"index.html": testIndexHTML})

	status, body := api.getPage("/book/intro")

	if status != http.StatusOK || body != testIndexHTML {
		t.Errorf("GET /book/intro = %d %q, want 200 with index.html", status, body)
	}
}

func TestStaticFileIsServedAsIs(t *testing.T) {
	const script = `console.log("app")`
	api := newStaticTestAPI(t, map[string]string{
		"index.html":      testIndexHTML,
		"assets/index.js": script,
	})

	status, body := api.getPage("/assets/index.js")

	if status != http.StatusOK || body != script {
		t.Errorf("GET /assets/index.js = %d %q, want 200 with the file", status, body)
	}
}

func TestUnknownAPIPathStaysProblemWithFrontend(t *testing.T) {
	api := newStaticTestAPI(t, map[string]string{"index.html": testIndexHTML})

	got := decode[httpapi.Problem](api.get("/api/no-such-endpoint").requireStatus(http.StatusNotFound))

	if got.Code != "not_found" {
		t.Errorf("code = %q, want not_found", got.Code)
	}
}

func TestDirectoryIsNotListed(t *testing.T) {
	api := newStaticTestAPI(t, map[string]string{
		"index.html":      testIndexHTML,
		"assets/index.js": `console.log("app")`,
	})

	status, body := api.getPage("/assets/")

	if status != http.StatusOK || body != testIndexHTML {
		t.Errorf("GET /assets/ = %d %q, want 200 with index.html", status, body)
	}
}
