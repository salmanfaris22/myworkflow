package middleware

import (
	"bufio"
	"fmt"
	"net"
	"net/http"
	"strings"
	"time"

	"myflow/backend/internal/pkg/applog"

	chimw "github.com/go-chi/chi/v5/middleware"
)

// AccessLog records API metrics in memory and appends each call to app.log.
type AccessLog struct {
	metrics *Metrics
	log     *applog.Logger
}

func NewAccessLog(log *applog.Logger, metrics *Metrics) *AccessLog {
	return &AccessLog{log: log, metrics: metrics}
}

func (a *AccessLog) Handler(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.URL.Path, "/api") || r.URL.Path == "/api/ws" {
			next.ServeHTTP(w, r)
			return
		}
		t0 := time.Now()
		rw := &statusWriter{ResponseWriter: w, status: http.StatusOK}
		next.ServeHTTP(rw, r)
		ms := float64(time.Since(t0).Microseconds()) / 1000

		user := User(r)
		ip := r.RemoteAddr
		if fwd := r.Header.Get("X-Forwarded-For"); fwd != "" {
			ip = strings.TrimSpace(strings.Split(fwd, ",")[0])
		} else if real := r.Header.Get("X-Real-IP"); real != "" {
			ip = real
		}

		reqID := chimw.GetReqID(r.Context())
		a.metrics.record(r.Method, r.URL.Path, r.URL.Path, rw.status, ms, user)
		if a.log != nil {
			a.log.API(user, r.Method, r.URL.Path, r.URL.RawQuery, ip, reqID, rw.status, ms)
		}
	})
}

// Log returns the file logger (may be nil).
func (a *AccessLog) Log() *applog.Logger { return a.log }

func (a *AccessLog) Metrics() *Metrics { return a.metrics }

type statusWriter struct {
	http.ResponseWriter
	status int
}

func (w *statusWriter) WriteHeader(code int) {
	w.status = code
	w.ResponseWriter.WriteHeader(code)
}

func (w *statusWriter) Hijack() (net.Conn, *bufio.ReadWriter, error) {
	if h, ok := w.ResponseWriter.(http.Hijacker); ok {
		return h.Hijack()
	}
	return nil, nil, fmt.Errorf("response writer does not support hijacking")
}

func (w *statusWriter) Flush() {
	if f, ok := w.ResponseWriter.(http.Flusher); ok {
		f.Flush()
	}
}
