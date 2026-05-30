package applog

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"
)

// Entry is one JSON line in app.log (API calls, server events).
type Entry struct {
	Time      string  `json:"time"`
	Kind      string  `json:"kind"`
	User      string  `json:"user,omitempty"`
	Method    string  `json:"method,omitempty"`
	Path      string  `json:"path,omitempty"`
	Query     string  `json:"query,omitempty"`
	Status    int     `json:"status,omitempty"`
	Ms        float64 `json:"ms,omitempty"`
	IP        string  `json:"ip,omitempty"`
	RequestID string  `json:"requestId,omitempty"`
	Message   string  `json:"message,omitempty"`
}

// Logger appends structured lines to app.log.
type Logger struct {
	mu   sync.Mutex
	path string
	f    *os.File
}

func New(path string) (*Logger, error) {
	if path == "" {
		path = "logs/app.log"
	}
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		return nil, err
	}
	f, err := os.OpenFile(path, os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o644)
	if err != nil {
		return nil, err
	}
	return &Logger{path: path, f: f}, nil
}

func (l *Logger) Path() string { return l.path }

func (l *Logger) Close() error {
	if l.f == nil {
		return nil
	}
	return l.f.Close()
}

func (l *Logger) write(e Entry) {
	if e.Time == "" {
		e.Time = time.Now().Format(time.RFC3339Nano)
	}
	b, err := json.Marshal(e)
	if err != nil {
		return
	}
	l.mu.Lock()
	defer l.mu.Unlock()
	_, _ = l.f.Write(append(b, '\n'))
}

// API logs an HTTP request/response.
func (l *Logger) API(user, method, path, query, ip, requestID string, status int, ms float64) {
	l.write(Entry{
		Kind: "api", User: user, Method: method, Path: path, Query: query,
		Status: status, Ms: ms, IP: ip, RequestID: requestID,
	})
}

// Event logs a server/system message.
func (l *Logger) Event(message string) {
	l.write(Entry{Kind: "event", Message: message})
}

// Tail returns the last matching lines (newest first).
func (l *Logger) Tail(filter string, limit int) ([]Entry, error) {
	if limit <= 0 {
		limit = 200
	}
	if limit > 2000 {
		limit = 2000
	}
	f, err := os.Open(l.path)
	if err != nil {
		if os.IsNotExist(err) {
			return nil, nil
		}
		return nil, err
	}
	defer f.Close()

	filter = strings.ToLower(strings.TrimSpace(filter))
	var lines []string
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		lines = append(lines, sc.Text())
	}
	if err := sc.Err(); err != nil {
		return nil, err
	}

	out := make([]Entry, 0, limit)
	for i := len(lines) - 1; i >= 0 && len(out) < limit; i-- {
		line := strings.TrimSpace(lines[i])
		if line == "" {
			continue
		}
		if filter != "" && !strings.Contains(strings.ToLower(line), filter) {
			continue
		}
		var e Entry
		if err := json.Unmarshal([]byte(line), &e); err != nil {
			e = Entry{Kind: "raw", Message: line, Time: time.Now().Format(time.RFC3339Nano)}
		}
		out = append(out, e)
	}
	return out, nil
}

// FileSize returns app.log size in bytes.
func (l *Logger) FileSize() (int64, error) {
	st, err := os.Stat(l.path)
	if err != nil {
		if os.IsNotExist(err) {
			return 0, nil
		}
		return 0, err
	}
	return st.Size(), nil
}

func FormatLine(e Entry) string {
	switch e.Kind {
	case "api":
		user := e.User
		if user == "" {
			user = "-"
		}
		q := ""
		if e.Query != "" {
			q = "?" + e.Query
		}
		return fmt.Sprintf("%s %s %s%s %d %.2fms user=%s ip=%s",
			e.Time, e.Method, e.Path, q, e.Status, e.Ms, user, e.IP)
	default:
		if e.Message != "" {
			return fmt.Sprintf("%s %s", e.Time, e.Message)
		}
		return e.Time
	}
}
