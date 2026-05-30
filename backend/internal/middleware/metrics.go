package middleware

import (
	"sort"
	"sync"
	"time"

	"myflow/backend/internal/lib/num"
)

type apiCall struct {
	Timestamp string  `json:"timestamp"`
	Method    string  `json:"method"`
	Path      string  `json:"path"`
	Status    int     `json:"status"`
	Ms        float64 `json:"ms"`
	User      string  `json:"user,omitempty"`
}

type pathStat struct {
	Count   int     `json:"count"`
	TotalMs float64 `json:"totalMs"`
}

type Metrics struct {
	mu        sync.Mutex
	total     int
	totalMs   float64
	byPath    map[string]*pathStat
	recent    []apiCall
	maxRecent int
}

func NewMetrics() *Metrics {
	return &Metrics{byPath: map[string]*pathStat{}, maxRecent: 120}
}

func (m *Metrics) record(method, pattern, path string, status int, ms float64, user string) {
	m.mu.Lock()
	defer m.mu.Unlock()
	m.total++
	m.totalMs += ms
	key := method + " " + pattern
	ps := m.byPath[key]
	if ps == nil {
		ps = &pathStat{}
		m.byPath[key] = ps
	}
	ps.Count++
	ps.TotalMs += ms
	m.recent = append(m.recent, apiCall{
		Timestamp: time.Now().Format(time.RFC3339Nano),
		Method: method, Path: path, Status: status, Ms: ms, User: user,
	})
	if len(m.recent) > m.maxRecent {
		m.recent = m.recent[len(m.recent)-m.maxRecent:]
	}
}

func (m *Metrics) Snapshot() map[string]any {
	m.mu.Lock()
	defer m.mu.Unlock()
	type row struct {
		Endpoint string  `json:"endpoint"`
		Count    int     `json:"count"`
		AvgMs    float64 `json:"avgMs"`
	}
	rows := make([]row, 0, len(m.byPath))
	for k, v := range m.byPath {
		rows = append(rows, row{Endpoint: k, Count: v.Count, AvgMs: num.Round2(v.TotalMs / float64(v.Count))})
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].Count > rows[j].Count })
	rec := make([]apiCall, len(m.recent))
	copy(rec, m.recent)
	for i := range rec {
		rec[i].Ms = num.Round2(rec[i].Ms)
	}
	avg := 0.0
	if m.total > 0 {
		avg = num.Round2(m.totalMs / float64(m.total))
	}
	for i, j := 0, len(rec)-1; i < j; i, j = i+1, j-1 {
		rec[i], rec[j] = rec[j], rec[i]
	}
	return map[string]any{"totalCalls": m.total, "avgMs": avg, "byEndpoint": rows, "recent": rec}
}
