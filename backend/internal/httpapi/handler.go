// Package httpapi exposes the booking service over HTTP.
package httpapi

import (
	"encoding/json"
	"net/http"
)

// NewHandler builds the root HTTP handler of the application.
func NewHandler() http.Handler {
	mux := http.NewServeMux()
	mux.HandleFunc("GET /api/health", func(w http.ResponseWriter, _ *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	})
	return mux
}
