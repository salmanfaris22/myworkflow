// myFlow — a single-file, Notion-style ultra project planner (v2).
//
// Backend : Go + Fiber (github.com/gofiber/fiber/v2)
// Storage : Gob-encoded binary files (data.gob, logs.gob, sessions.gob).
// Auth    : multi-user, bcrypt password hashing, expiring tokens that
//
//	survive restarts (persisted to sessions.gob).
//
// Frontend: single-file React + axios + Tailwind + react-icons (index.html).
//
// Run:   make           (or: go run .)
// Open:  http://localhost:8080
// Login: admin@gmail.com / admin@123
package main

import (
	"bytes"
	"crypto/rand"
	"encoding/gob"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log"
	"os"
	"runtime"
	"sort"
	"sync"
	"time"

	"github.com/gofiber/fiber/v2"
	"github.com/gofiber/fiber/v2/middleware/recover"
	"golang.org/x/crypto/bcrypt"
)

// ---------------------------------------------------------------------------
// Data model
// ---------------------------------------------------------------------------

// Item is one node anywhere in the hierarchy. Type may be a built-in
// (project/module/feature/task/subtask/bug/feature_request/improvement) or a
// user-defined custom type. The tree is built from ParentID → unlimited depth.
type Item struct {
	ID          string   `json:"id"`
	Type        string   `json:"type"`
	Title       string   `json:"title"`
	Description string   `json:"description"`
	ParentID    string   `json:"parentId"`
	Status      string   `json:"status"`
	Priority    string   `json:"priority"`
	Assignee    string   `json:"assignee"`
	DueDate     string   `json:"dueDate"`
	CreatedDate string   `json:"createdDate"`
	UpdatedDate string   `json:"updatedDate"`
	Progress    int      `json:"progress"`
	RelatedIDs  []string `json:"relatedIds"`
	SprintID    string   `json:"sprintId"`
	ReleaseID   string   `json:"releaseId"`
	Tags        []string `json:"tags"`
	Order       int      `json:"order"`
}

type Sprint struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Goal      string `json:"goal"`
	StartDate string `json:"startDate"`
	EndDate   string `json:"endDate"`
	State     string `json:"state"`
	ProjectID string `json:"projectId"`
}

type Release struct {
	ID        string `json:"id"`
	Name      string `json:"name"`
	Date      string `json:"date"`
	ProjectID string `json:"projectId"`
	Notes     string `json:"notes"`
}

type LogEntry struct {
	ID        string `json:"id"`
	Timestamp string `json:"timestamp"` // RFC3339Nano — millisecond precision shown in UI
	User      string `json:"user"`
	Action    string `json:"action"`
	Entity    string `json:"entity"`
	EntityID  string `json:"entityId"`
	Title     string `json:"title"`
	Details   string `json:"details"`
}

// User — PasswordHash is never serialized to the client (json:"-").
type User struct {
	Email        string `json:"email"`
	Name         string `json:"name"`
	Role         string `json:"role"` // admin | member
	PasswordHash string `json:"-"`
	CreatedDate  string `json:"createdDate"`
}

// ItemType is a user-defined type (built-ins live in the frontend).
type ItemType struct {
	Name  string `json:"name"`
	Color string `json:"color"`
	Icon  string `json:"icon"`
}

// Comment is a lightweight text note on an item. ParentID (optional) makes it
// a reply to another comment; Resolved marks a thread as handled.
type Comment struct {
	ID        string `json:"id"`
	ItemID    string `json:"itemId"`
	ParentID  string `json:"parentId"`
	User      string `json:"user"`
	Text      string `json:"text"`
	Timestamp string `json:"timestamp"`
	EditedAt  string `json:"editedAt"`
	Resolved  bool   `json:"resolved"`
}

// State is the whole persisted document.
type State struct {
	Items    []Item     `json:"items"`
	Sprints  []Sprint   `json:"sprints"`
	Releases []Release  `json:"releases"`
	Users    []User     `json:"users"`
	Types    []ItemType `json:"types"`
	Comments []Comment  `json:"comments"`
}

// ---------------------------------------------------------------------------
// Store
// ---------------------------------------------------------------------------

const (
	dataFile    = "data.gob"
	logFile     = "logs.gob"
	sessionFile = "sessions.gob"
	appVersion  = "2.0"
)

var startedAt = time.Now()

type Store struct {
	mu    sync.Mutex
	state State
	logs  []LogEntry
}

func NewStore() *Store {
	s := &Store{}
	s.load()
	return s
}

func (s *Store) load() {
	if b, err := os.ReadFile(dataFile); err == nil {
		_ = gob.NewDecoder(bytes.NewReader(b)).Decode(&s.state)
	}
	if b, err := os.ReadFile(logFile); err == nil {
		_ = gob.NewDecoder(bytes.NewReader(b)).Decode(&s.logs)
	}
	if len(s.state.Items) == 0 {
		s.seed()
	}
	if len(s.state.Users) == 0 {
		s.seedUsers()
	}
	s.persistLocked()
}

// writeAtomic writes via a temp file + rename so a crash mid-write can't
// corrupt the data file (basic concurrency/durability safety).
func writeAtomic(path string, b []byte) {
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, b, 0o644); err != nil {
		return
	}
	_ = os.Rename(tmp, path)
}

func (s *Store) persistLocked() {
	var sb bytes.Buffer
	if err := gob.NewEncoder(&sb).Encode(s.state); err == nil {
		writeAtomic(dataFile, sb.Bytes())
	}
	var lb bytes.Buffer
	if err := gob.NewEncoder(&lb).Encode(s.logs); err == nil {
		writeAtomic(logFile, lb.Bytes())
	}
}

func (s *Store) addLogLocked(user, action, entity, id, title, details string) {
	s.logs = append(s.logs, LogEntry{
		ID:        newID(),
		Timestamp: time.Now().Format(time.RFC3339Nano),
		User:      user, Action: action, Entity: entity,
		EntityID: id, Title: title, Details: details,
	})
	if len(s.logs) > 8000 {
		s.logs = s.logs[len(s.logs)-8000:]
	}
}

func (s *Store) seedUsers() {
	hash, _ := bcrypt.GenerateFromPassword([]byte(defaultAdminPassword), bcrypt.DefaultCost)
	s.state.Users = []User{
		{Email: defaultAdminEmail, Name: "Admin", Role: "admin", PasswordHash: string(hash), CreatedDate: time.Now().Format(time.RFC3339)},
	}
}

func (s *Store) seed() {
	now := time.Now()
	mk := func(id, typ, title, parent, status, prio, assignee, due string, progress, order int) Item {
		return Item{
			ID: id, Type: typ, Title: title, ParentID: parent,
			Status: status, Priority: prio, Assignee: assignee,
			DueDate: due, Progress: progress, Order: order,
			CreatedDate: now.Format(time.RFC3339), UpdatedDate: now.Format(time.RFC3339),
			RelatedIDs: []string{}, Tags: []string{},
		}
	}
	d := func(days int) string { return now.AddDate(0, 0, days).Format("2006-01-02") }

	s.state.Items = []Item{
		mk("p_erp", "project", "ERP System", "", "In Progress", "Critical", "admin@gmail.com", d(120), 35, 0),
		mk("m_erp_inv", "module", "Inventory", "p_erp", "In Progress", "High", "admin@gmail.com", d(40), 50, 0),
		mk("f_erp_stock", "feature", "Stock Movements", "m_erp_inv", "In Progress", "High", "admin@gmail.com", d(20), 60, 0),
		mk("t_erp_in", "task", "Build inbound stock API", "f_erp_stock", "Done", "High", "admin@gmail.com", d(-2), 100, 0),
		mk("t_erp_out", "task", "Build outbound stock API", "f_erp_stock", "In Progress", "High", "admin@gmail.com", d(5), 40, 1),
		mk("s_erp_out1", "subtask", "Validate negative stock", "t_erp_out", "Todo", "Medium", "admin@gmail.com", d(4), 0, 0),
		mk("b_erp_1", "bug", "Stock count drifts on concurrent edits", "f_erp_stock", "Blocked", "Critical", "admin@gmail.com", d(2), 10, 2),
		mk("m_erp_acc", "module", "Accounting", "p_erp", "Todo", "High", "admin@gmail.com", d(80), 5, 1),
		mk("p_lms", "project", "LMS Platform", "", "In Progress", "High", "admin@gmail.com", d(90), 20, 1),
		mk("m_lms_course", "module", "Courses", "p_lms", "In Progress", "High", "admin@gmail.com", d(30), 30, 0),
		mk("f_lms_player", "feature", "Video Player", "m_lms_course", "Review", "High", "admin@gmail.com", d(10), 80, 0),
		mk("t_lms_resume", "task", "Resume playback position", "f_lms_player", "Testing", "Medium", "admin@gmail.com", d(3), 70, 0),
		mk("fr_lms_1", "feature_request", "Add live cohort classes", "p_lms", "Backlog", "Medium", "admin@gmail.com", d(60), 0, 2),
		mk("p_crm", "project", "CRM", "", "Todo", "Medium", "admin@gmail.com", d(150), 5, 2),
		mk("m_crm_pipe", "module", "Sales Pipeline", "p_crm", "Backlog", "Medium", "admin@gmail.com", d(70), 0, 0),
		mk("p_mob", "project", "Mobile App", "", "Backlog", "Medium", "admin@gmail.com", d(200), 0, 3),
		mk("imp_mob_1", "improvement", "Reduce cold-start time", "p_mob", "Backlog", "Low", "admin@gmail.com", d(45), 0, 0),
	}
	s.state.Items[4].SprintID = "sp_1"
	s.state.Items[5].SprintID = "sp_1"
	// a cross-project relation so the graph view shows a connection
	s.state.Items[10].RelatedIDs = []string{"f_erp_stock"}

	s.state.Sprints = []Sprint{
		{ID: "sp_1", Name: "Sprint 12 — Inventory push", Goal: "Ship outbound stock", StartDate: d(-7), EndDate: d(7), State: "current", ProjectID: "p_erp"},
		{ID: "sp_2", Name: "Sprint 13 — Accounting kickoff", Goal: "Start ledger work", StartDate: d(8), EndDate: d(22), State: "upcoming", ProjectID: "p_erp"},
		{ID: "sp_0", Name: "Sprint 11 — Inbound", Goal: "Inbound stock done", StartDate: d(-21), EndDate: d(-8), State: "completed", ProjectID: "p_erp"},
	}
	s.state.Releases = []Release{
		{ID: "r_erp_1", Name: "ERP v1.0", Date: d(120), ProjectID: "p_erp", Notes: "Inventory + Accounting GA"},
		{ID: "r_lms_1", Name: "LMS v2.0", Date: d(90), ProjectID: "p_lms", Notes: "New course player"},
		{ID: "r_crm_1", Name: "CRM Beta", Date: d(150), ProjectID: "p_crm", Notes: "Pipeline beta"},
	}
	s.state.Types = []ItemType{}
	s.state.Comments = []Comment{}
	s.addLogLocked("system", "seed", "system", "", "", "Initial demo data created")
}

func newID() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// ---------------------------------------------------------------------------
// Sessions — expiring, persisted to sessions.gob.
// ---------------------------------------------------------------------------

const (
	defaultAdminEmail    = "admin@gmail.com"
	defaultAdminPassword = "admin@123"
	sessionTTL           = 7 * 24 * time.Hour
)

type Session struct {
	Token   string
	User    string
	Expires time.Time
}

type Sessions struct {
	mu    sync.Mutex
	byTok map[string]Session
}

func NewSessions() *Sessions {
	s := &Sessions{byTok: map[string]Session{}}
	if b, err := os.ReadFile(sessionFile); err == nil {
		var list []Session
		if gob.NewDecoder(bytes.NewReader(b)).Decode(&list) == nil {
			for _, sess := range list {
				if time.Now().Before(sess.Expires) {
					s.byTok[sess.Token] = sess
				}
			}
		}
	}
	return s
}

func (s *Sessions) persistLocked() {
	list := make([]Session, 0, len(s.byTok))
	for _, v := range s.byTok {
		list = append(list, v)
	}
	var b bytes.Buffer
	if gob.NewEncoder(&b).Encode(list) == nil {
		writeAtomic(sessionFile, b.Bytes())
	}
}

func (s *Sessions) create(user string) string {
	tok := newID() + newID()
	s.mu.Lock()
	s.byTok[tok] = Session{Token: tok, User: user, Expires: time.Now().Add(sessionTTL)}
	s.persistLocked()
	s.mu.Unlock()
	return tok
}

func (s *Sessions) user(tok string) (string, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	sess, ok := s.byTok[tok]
	if !ok || time.Now().After(sess.Expires) {
		if ok {
			delete(s.byTok, tok)
			s.persistLocked()
		}
		return "", false
	}
	return sess.User, true
}

func (s *Sessions) destroy(tok string) {
	s.mu.Lock()
	delete(s.byTok, tok)
	s.persistLocked()
	s.mu.Unlock()
}

func (s *Sessions) count() int {
	s.mu.Lock()
	defer s.mu.Unlock()
	return len(s.byTok)
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

type Server struct {
	store    *Store
	sessions *Sessions
	metrics  *APIMetrics
}

// ---------------------------------------------------------------------------
// API metrics — counts every /api request and its latency (ms), so the UI can
// show "how many times an endpoint was called and how long it took".
// ---------------------------------------------------------------------------

type apiCall struct {
	Timestamp string  `json:"timestamp"`
	Method    string  `json:"method"`
	Path      string  `json:"path"`
	Status    int     `json:"status"`
	Ms        float64 `json:"ms"`
}

type pathStat struct {
	Count   int     `json:"count"`
	TotalMs float64 `json:"totalMs"`
}

type APIMetrics struct {
	mu        sync.Mutex
	total     int
	totalMs   float64
	byPath    map[string]*pathStat // keyed "METHOD /path"
	recent    []apiCall            // ring buffer of the last N calls
	maxRecent int
}

func NewAPIMetrics() *APIMetrics { return &APIMetrics{byPath: map[string]*pathStat{}, maxRecent: 60} }

func (m *APIMetrics) recordPattern(method, pattern, path string, status int, ms float64) {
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
	m.recent = append(m.recent, apiCall{Timestamp: time.Now().Format(time.RFC3339Nano), Method: method, Path: path, Status: status, Ms: ms})
	if len(m.recent) > m.maxRecent {
		m.recent = m.recent[len(m.recent)-m.maxRecent:]
	}
}

// middleware times each request (skips the static index route).
func (m *APIMetrics) middleware(c *fiber.Ctx) error {
	if len(c.Path()) < 4 || c.Path()[:4] != "/api" {
		return c.Next()
	}
	t0 := time.Now()
	err := c.Next()
	ms := float64(time.Since(t0).Microseconds()) / 1000.0
	// aggregate by the route pattern (e.g. /api/items/:id) so per-id calls
	// don't fragment the stats; the recent list keeps the concrete path.
	pattern := c.Path()
	if c.Route() != nil && c.Route().Path != "" {
		pattern = c.Route().Path
	}
	m.recordPattern(c.Method(), pattern, c.Path(), c.Response().StatusCode(), ms)
	return err
}

func (m *APIMetrics) snapshot() fiber.Map {
	m.mu.Lock()
	defer m.mu.Unlock()
	type row struct {
		Endpoint string  `json:"endpoint"`
		Count    int     `json:"count"`
		AvgMs    float64 `json:"avgMs"`
	}
	rows := make([]row, 0, len(m.byPath))
	for k, v := range m.byPath {
		rows = append(rows, row{Endpoint: k, Count: v.Count, AvgMs: round2(v.TotalMs / float64(v.Count))})
	}
	sort.Slice(rows, func(i, j int) bool { return rows[i].Count > rows[j].Count })
	rec := make([]apiCall, len(m.recent))
	copy(rec, m.recent)
	for i := range rec {
		rec[i].Ms = round2(rec[i].Ms)
	}
	avg := 0.0
	if m.total > 0 {
		avg = round2(m.totalMs / float64(m.total))
	}
	// newest first
	for i, j := 0, len(rec)-1; i < j; i, j = i+1, j-1 {
		rec[i], rec[j] = rec[j], rec[i]
	}
	return fiber.Map{"totalCalls": m.total, "avgMs": avg, "byEndpoint": rows, "recent": rec}
}

func round2(f float64) float64 { return float64(int(f*100+0.5)) / 100 }

func (sv *Server) handleMetrics(c *fiber.Ctx) error { return c.JSON(sv.metrics.snapshot()) }

func (sv *Server) authRequired(c *fiber.Ctx) error {
	tok := ""
	if h := c.Get("Authorization"); len(h) > 7 && h[:7] == "Bearer " {
		tok = h[7:]
	}
	user, ok := sv.sessions.user(tok)
	if !ok {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "unauthorized"})
	}
	c.Locals("user", user)
	return c.Next()
}

func currentUser(c *fiber.Ctx) string {
	if u, ok := c.Locals("user").(string); ok {
		return u
	}
	return ""
}

func (sv *Server) findUser(email string) *User {
	for i := range sv.store.state.Users {
		if sv.store.state.Users[i].Email == email {
			return &sv.store.state.Users[i]
		}
	}
	return nil
}

func (sv *Server) handleLogin(c *fiber.Ctx) error {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "bad request"})
	}
	sv.store.mu.Lock()
	u := sv.findUser(req.Email)
	var hash string
	if u != nil {
		hash = u.PasswordHash
	}
	sv.store.mu.Unlock()
	if u == nil || bcrypt.CompareHashAndPassword([]byte(hash), []byte(req.Password)) != nil {
		return c.Status(fiber.StatusUnauthorized).JSON(fiber.Map{"error": "invalid credentials"})
	}
	tok := sv.sessions.create(req.Email)
	sv.store.mu.Lock()
	sv.store.addLogLocked(req.Email, "login", "auth", "", "", "Signed in")
	sv.store.persistLocked()
	sv.store.mu.Unlock()
	return c.JSON(fiber.Map{"token": tok, "user": u})
}

func (sv *Server) handleLogout(c *fiber.Ctx) error {
	tok := ""
	if h := c.Get("Authorization"); len(h) > 7 {
		tok = h[7:]
	}
	sv.sessions.destroy(tok)
	return c.JSON(fiber.Map{"ok": true})
}

func (sv *Server) handleMe(c *fiber.Ctx) error {
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	u := sv.findUser(currentUser(c))
	if u == nil {
		return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "not found"})
	}
	return c.JSON(u)
}

func (sv *Server) handleState(c *fiber.Ctx) error {
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	return c.JSON(sv.store.state)
}

func (sv *Server) handleLogs(c *fiber.Ctx) error {
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	out := make([]LogEntry, len(sv.store.logs))
	copy(out, sv.store.logs)
	sort.Slice(out, func(i, j int) bool { return out[i].Timestamp > out[j].Timestamp })
	return c.JSON(out)
}

// handleServerInfo exposes runtime/server diagnostics for the Server Info panel.
func (sv *Server) handleServerInfo(c *fiber.Ctx) error {
	sv.store.mu.Lock()
	items, sprints, releases, users, comments := len(sv.store.state.Items), len(sv.store.state.Sprints), len(sv.store.state.Releases), len(sv.store.state.Users), len(sv.store.state.Comments)
	logs := len(sv.store.logs)
	sv.store.mu.Unlock()

	fileSize := func(p string) int64 {
		if fi, err := os.Stat(p); err == nil {
			return fi.Size()
		}
		return 0
	}
	var ms runtime.MemStats
	runtime.ReadMemStats(&ms)
	host, _ := os.Hostname()

	return c.JSON(fiber.Map{
		"app":            "myFlow",
		"version":        appVersion,
		"goVersion":      runtime.Version(),
		"os":             runtime.GOOS,
		"arch":           runtime.GOARCH,
		"hostname":       host,
		"pid":            os.Getpid(),
		"startedAt":      startedAt.Format(time.RFC3339),
		"uptimeSeconds":  int(time.Since(startedAt).Seconds()),
		"now":            time.Now().Format(time.RFC3339Nano),
		"numGoroutine":   runtime.NumGoroutine(),
		"numCPU":         runtime.NumCPU(),
		"allocBytes":     ms.Alloc,
		"sysBytes":       ms.Sys,
		"activeSessions": sv.sessions.count(),
		"counts":         fiber.Map{"items": items, "sprints": sprints, "releases": releases, "users": users, "comments": comments, "logs": logs},
		"storage":        fiber.Map{"dataBytes": fileSize(dataFile), "logBytes": fileSize(logFile), "sessionBytes": fileSize(sessionFile)},
	})
}

// ---- Users ----

func (sv *Server) handleUsers(c *fiber.Ctx) error {
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	return c.JSON(sv.store.state.Users)
}

func (sv *Server) createUser(c *fiber.Ctx) error {
	var req struct {
		Email, Name, Role, Password string
	}
	if err := c.BodyParser(&req); err != nil || req.Email == "" || req.Password == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "email and password required"})
	}
	if req.Role == "" {
		req.Role = "member"
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	if sv.findUser(req.Email) != nil {
		return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "user exists"})
	}
	u := User{Email: req.Email, Name: req.Name, Role: req.Role, PasswordHash: string(hash), CreatedDate: time.Now().Format(time.RFC3339)}
	sv.store.state.Users = append(sv.store.state.Users, u)
	sv.store.addLogLocked(currentUser(c), "create", "user", req.Email, req.Name, "Added user ("+req.Role+")")
	sv.store.persistLocked()
	return c.JSON(u)
}

// ---- Types ----

func (sv *Server) createType(c *fiber.Ctx) error {
	var in ItemType
	if err := c.BodyParser(&in); err != nil || in.Name == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "name required"})
	}
	if in.Color == "" {
		in.Color = "#64748b"
	}
	if in.Icon == "" {
		in.Icon = "FiTag"
	}
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	for _, t := range sv.store.state.Types {
		if t.Name == in.Name {
			return c.Status(fiber.StatusConflict).JSON(fiber.Map{"error": "type exists"})
		}
	}
	sv.store.state.Types = append(sv.store.state.Types, in)
	sv.store.addLogLocked(currentUser(c), "create", "type", in.Name, in.Name, "Added custom type")
	sv.store.persistLocked()
	return c.JSON(in)
}

// ---- Comments ----

func (sv *Server) createComment(c *fiber.Ctx) error {
	var in Comment
	if err := c.BodyParser(&in); err != nil || in.ItemID == "" || in.Text == "" {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "itemId and text required"})
	}
	in.ID = newID()
	in.User = currentUser(c)
	in.Timestamp = time.Now().Format(time.RFC3339Nano)
	in.Resolved = false
	in.EditedAt = ""
	sv.store.mu.Lock()
	sv.store.state.Comments = append(sv.store.state.Comments, in)
	verb := "Commented"
	if in.ParentID != "" {
		verb = "Replied"
	}
	sv.store.addLogLocked(in.User, "comment", "item", in.ItemID, "", verb)
	sv.store.persistLocked()
	sv.store.mu.Unlock()
	return c.JSON(in)
}

// updateComment edits text and/or toggles the resolved flag.
func (sv *Server) updateComment(c *fiber.Ctx) error {
	id := c.Params("id")
	var in struct {
		Text     *string `json:"text"`
		Resolved *bool   `json:"resolved"`
	}
	if err := c.BodyParser(&in); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "bad request"})
	}
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	for i := range sv.store.state.Comments {
		if sv.store.state.Comments[i].ID == id {
			cm := &sv.store.state.Comments[i]
			detail := "Edited comment"
			if in.Text != nil {
				cm.Text = *in.Text
				cm.EditedAt = time.Now().Format(time.RFC3339Nano)
			}
			if in.Resolved != nil {
				cm.Resolved = *in.Resolved
				if *in.Resolved {
					detail = "Resolved thread"
				} else {
					detail = "Reopened thread"
				}
			}
			sv.store.addLogLocked(currentUser(c), "comment", "item", cm.ItemID, "", detail)
			sv.store.persistLocked()
			return c.JSON(cm)
		}
	}
	return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "not found"})
}

// deleteComment removes a comment and any replies to it.
func (sv *Server) deleteComment(c *fiber.Ctx) error {
	id := c.Params("id")
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	var itemID string
	kept := sv.store.state.Comments[:0]
	for _, cm := range sv.store.state.Comments {
		if cm.ID == id || cm.ParentID == id {
			itemID = cm.ItemID
			continue
		}
		kept = append(kept, cm)
	}
	sv.store.state.Comments = kept
	sv.store.addLogLocked(currentUser(c), "comment", "item", itemID, "", "Deleted comment")
	sv.store.persistLocked()
	return c.JSON(fiber.Map{"ok": true})
}

// ---- Items ----

func (sv *Server) createItem(c *fiber.Ctx) error {
	var in Item
	if err := c.BodyParser(&in); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "bad request"})
	}
	now := time.Now().Format(time.RFC3339)
	in.ID = newID()
	in.CreatedDate = now
	in.UpdatedDate = now
	if in.Status == "" {
		in.Status = "Backlog"
	}
	if in.Priority == "" {
		in.Priority = "Medium"
	}
	if in.RelatedIDs == nil {
		in.RelatedIDs = []string{}
	}
	if in.Tags == nil {
		in.Tags = []string{}
	}
	sv.store.mu.Lock()
	sv.store.state.Items = append(sv.store.state.Items, in)
	sv.store.addLogLocked(currentUser(c), "create", "item", in.ID, in.Title, fmt.Sprintf("Created %s", in.Type))
	sv.store.persistLocked()
	sv.store.mu.Unlock()
	return c.JSON(in)
}

func (sv *Server) updateItem(c *fiber.Ctx) error {
	id := c.Params("id")
	var in Item
	if err := c.BodyParser(&in); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "bad request"})
	}
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	for i := range sv.store.state.Items {
		if sv.store.state.Items[i].ID == id {
			old := sv.store.state.Items[i]
			in.ID = id
			in.CreatedDate = old.CreatedDate
			in.UpdatedDate = time.Now().Format(time.RFC3339)
			if in.RelatedIDs == nil {
				in.RelatedIDs = []string{}
			}
			if in.Tags == nil {
				in.Tags = []string{}
			}
			sv.store.state.Items[i] = in
			details := "Updated"
			if old.Status != in.Status {
				details = fmt.Sprintf("Status %s → %s", old.Status, in.Status)
			} else if old.Progress != in.Progress {
				details = fmt.Sprintf("Progress %d%% → %d%%", old.Progress, in.Progress)
			}
			sv.store.addLogLocked(currentUser(c), "update", "item", id, in.Title, details)
			sv.store.persistLocked()
			return c.JSON(in)
		}
	}
	return c.Status(fiber.StatusNotFound).JSON(fiber.Map{"error": "not found"})
}

// reorderItems bulk-updates order (+ optional status) for board/tree DnD.
func (sv *Server) reorderItems(c *fiber.Ctx) error {
	var req []struct {
		ID     string `json:"id"`
		Order  int    `json:"order"`
		Status string `json:"status"`
	}
	if err := c.BodyParser(&req); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "bad request"})
	}
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	index := map[string]int{}
	for i := range sv.store.state.Items {
		index[sv.store.state.Items[i].ID] = i
	}
	for _, r := range req {
		if i, ok := index[r.ID]; ok {
			sv.store.state.Items[i].Order = r.Order
			if r.Status != "" {
				sv.store.state.Items[i].Status = r.Status
				if r.Status == "Done" {
					sv.store.state.Items[i].Progress = 100
				}
			}
			sv.store.state.Items[i].UpdatedDate = time.Now().Format(time.RFC3339)
		}
	}
	sv.store.addLogLocked(currentUser(c), "reorder", "item", "", "", fmt.Sprintf("Reordered %d item(s)", len(req)))
	sv.store.persistLocked()
	return c.JSON(fiber.Map{"ok": true})
}

func (sv *Server) deleteItem(c *fiber.Ctx) error {
	id := c.Params("id")
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()

	toDelete := map[string]bool{id: true}
	changed := true
	for changed {
		changed = false
		for _, it := range sv.store.state.Items {
			if !toDelete[it.ID] && toDelete[it.ParentID] {
				toDelete[it.ID] = true
				changed = true
			}
		}
	}
	var title string
	kept := sv.store.state.Items[:0]
	for _, it := range sv.store.state.Items {
		if toDelete[it.ID] {
			if it.ID == id {
				title = it.Title
			}
			continue
		}
		rel := it.RelatedIDs[:0]
		for _, rid := range it.RelatedIDs {
			if !toDelete[rid] {
				rel = append(rel, rid)
			}
		}
		it.RelatedIDs = rel
		kept = append(kept, it)
	}
	sv.store.state.Items = kept
	// drop comments on deleted items
	kc := sv.store.state.Comments[:0]
	for _, cm := range sv.store.state.Comments {
		if !toDelete[cm.ItemID] {
			kc = append(kc, cm)
		}
	}
	sv.store.state.Comments = kc
	sv.store.addLogLocked(currentUser(c), "delete", "item", id, title, fmt.Sprintf("Deleted with %d descendant(s)", len(toDelete)-1))
	sv.store.persistLocked()
	return c.JSON(fiber.Map{"deleted": len(toDelete)})
}

// ---- Sprints / Releases ----

func (sv *Server) upsertSprint(c *fiber.Ctx) error {
	var in Sprint
	if err := c.BodyParser(&in); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "bad request"})
	}
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	if in.ID == "" {
		in.ID = newID()
		sv.store.state.Sprints = append(sv.store.state.Sprints, in)
		sv.store.addLogLocked(currentUser(c), "create", "sprint", in.ID, in.Name, "Created sprint")
	} else {
		found := false
		for i := range sv.store.state.Sprints {
			if sv.store.state.Sprints[i].ID == in.ID {
				sv.store.state.Sprints[i] = in
				found = true
				break
			}
		}
		if !found {
			sv.store.state.Sprints = append(sv.store.state.Sprints, in)
		}
		sv.store.addLogLocked(currentUser(c), "update", "sprint", in.ID, in.Name, "Updated sprint")
	}
	sv.store.persistLocked()
	return c.JSON(in)
}

func (sv *Server) upsertRelease(c *fiber.Ctx) error {
	var in Release
	if err := c.BodyParser(&in); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "bad request"})
	}
	sv.store.mu.Lock()
	defer sv.store.mu.Unlock()
	if in.ID == "" {
		in.ID = newID()
		sv.store.state.Releases = append(sv.store.state.Releases, in)
		sv.store.addLogLocked(currentUser(c), "create", "release", in.ID, in.Name, "Created release")
	} else {
		found := false
		for i := range sv.store.state.Releases {
			if sv.store.state.Releases[i].ID == in.ID {
				sv.store.state.Releases[i] = in
				found = true
				break
			}
		}
		if !found {
			sv.store.state.Releases = append(sv.store.state.Releases, in)
		}
		sv.store.addLogLocked(currentUser(c), "update", "release", in.ID, in.Name, "Updated release")
	}
	sv.store.persistLocked()
	return c.JSON(in)
}

// ---------------------------------------------------------------------------
// Export / Import
// ---------------------------------------------------------------------------

type exportDoc struct {
	Meta struct {
		App         string `json:"app"`
		Version     string `json:"version"`
		ExportedAt  string `json:"exportedAt"`
		ExportedBy  string `json:"exportedBy"`
		Scope       string `json:"scope"`
		Description string `json:"description"`
	} `json:"meta"`
	Summary struct {
		Projects        int            `json:"projects"`
		TotalItems      int            `json:"totalItems"`
		ItemsByType     map[string]int `json:"itemsByType"`
		ItemsByStatus   map[string]int `json:"itemsByStatus"`
		ItemsByPriority map[string]int `json:"itemsByPriority"`
		OverallProgress int            `json:"overallProgress"`
		Sprints         int            `json:"sprints"`
		Releases        int            `json:"releases"`
		LogEntries      int            `json:"logEntries"`
	} `json:"summary"`
	Projects []*exportNode `json:"projects"`
	Sprints  []Sprint      `json:"sprints"`
	Releases []Release     `json:"releases"`
	Comments []Comment     `json:"comments"`
	Logs     []LogEntry    `json:"activityLog"`
}

type exportNode struct {
	Item
	Children []*exportNode `json:"children,omitempty"`
}

func (sv *Server) handleExport(c *fiber.Ctx) error {
	projectID := c.Query("project") // optional: export a single project

	sv.store.mu.Lock()
	st := sv.store.state
	logsCopy := make([]LogEntry, len(sv.store.logs))
	copy(logsCopy, sv.store.logs)
	sv.store.mu.Unlock()

	childrenOf := map[string][]Item{}
	for _, it := range st.Items {
		childrenOf[it.ParentID] = append(childrenOf[it.ParentID], it)
	}
	sortItems := func(s []Item) {
		sort.Slice(s, func(i, j int) bool {
			if s[i].Order != s[j].Order {
				return s[i].Order < s[j].Order
			}
			return s[i].Title < s[j].Title
		})
	}
	var prog func(id string) int
	prog = func(id string) int {
		kids := childrenOf[id]
		if len(kids) == 0 {
			for _, it := range st.Items {
				if it.ID == id {
					if it.Status == "Done" {
						return 100
					}
					return it.Progress
				}
			}
			return 0
		}
		sum := 0
		for _, k := range kids {
			sum += prog(k.ID)
		}
		return sum / len(kids)
	}
	// set of ids included (for filtering sprints/releases/logs in project scope)
	included := map[string]bool{}
	var build func(it Item) *exportNode
	build = func(it Item) *exportNode {
		included[it.ID] = true
		it.Progress = prog(it.ID)
		n := &exportNode{Item: it}
		kids := childrenOf[it.ID]
		sortItems(kids)
		for _, k := range kids {
			n.Children = append(n.Children, build(k))
		}
		return n
	}

	var doc exportDoc
	doc.Meta.App = "myFlow"
	doc.Meta.Version = appVersion
	doc.Meta.ExportedAt = time.Now().Format(time.RFC3339)
	doc.Meta.ExportedBy = currentUser(c)
	doc.Summary.ItemsByType = map[string]int{}
	doc.Summary.ItemsByStatus = map[string]int{}
	doc.Summary.ItemsByPriority = map[string]int{}

	roots := childrenOf[""]
	sortItems(roots)
	if projectID != "" {
		filtered := roots[:0]
		for _, r := range roots {
			if r.ID == projectID {
				filtered = append(filtered, r)
			}
		}
		roots = filtered
		doc.Meta.Scope = "project:" + projectID
		doc.Meta.Description = "Single-project myFlow export."
	} else {
		doc.Meta.Scope = "workspace"
		doc.Meta.Description = "Full myFlow workspace export — projects, modules, features, tasks, subtasks, bugs, sprints, releases, comments and the complete activity log."
	}
	for _, r := range roots {
		doc.Projects = append(doc.Projects, build(r))
	}
	progSum := 0
	for _, r := range roots {
		progSum += prog(r.ID)
	}
	if len(roots) > 0 {
		doc.Summary.OverallProgress = progSum / len(roots)
	}
	for id := range included {
		for _, it := range st.Items {
			if it.ID == id {
				doc.Summary.ItemsByType[it.Type]++
				doc.Summary.ItemsByStatus[it.Status]++
				doc.Summary.ItemsByPriority[it.Priority]++
			}
		}
	}
	for _, sp := range st.Sprints {
		if projectID == "" || sp.ProjectID == projectID {
			doc.Sprints = append(doc.Sprints, sp)
		}
	}
	for _, r := range st.Releases {
		if projectID == "" || r.ProjectID == projectID {
			doc.Releases = append(doc.Releases, r)
		}
	}
	for _, cm := range st.Comments {
		if projectID == "" || included[cm.ItemID] {
			doc.Comments = append(doc.Comments, cm)
		}
	}
	doc.Summary.Projects = len(roots)
	doc.Summary.TotalItems = len(included)
	doc.Summary.Sprints = len(doc.Sprints)
	doc.Summary.Releases = len(doc.Releases)
	logsOut := logsCopy
	if projectID != "" {
		logsOut = logsOut[:0]
		for _, l := range logsCopy {
			if included[l.EntityID] {
				logsOut = append(logsOut, l)
			}
		}
	}
	sort.Slice(logsOut, func(i, j int) bool { return logsOut[i].Timestamp > logsOut[j].Timestamp })
	doc.Logs = logsOut
	doc.Summary.LogEntries = len(logsOut)

	pretty, err := json.MarshalIndent(doc, "", "  ")
	if err != nil {
		return c.Status(fiber.StatusInternalServerError).JSON(fiber.Map{"error": "encode failed"})
	}
	name := "myflow-export"
	if projectID != "" {
		name = "myflow-project-" + projectID
	}
	filename := fmt.Sprintf("%s-%s.json", name, time.Now().Format("2006-01-02"))
	c.Set("Content-Type", "application/json")
	c.Set("Content-Disposition", fmt.Sprintf("attachment; filename=%q", filename))
	return c.Send(pretty)
}

// handleImport accepts a previously exported document (nested) or a flat
// {items,sprints,releases} payload and replaces the workspace content.
func (sv *Server) handleImport(c *fiber.Ctx) error {
	var raw struct {
		Projects []*exportNode `json:"projects"`
		Items    []Item        `json:"items"`
		Sprints  []Sprint      `json:"sprints"`
		Releases []Release     `json:"releases"`
		Comments []Comment     `json:"comments"`
	}
	if err := c.BodyParser(&raw); err != nil {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "invalid JSON"})
	}
	var items []Item
	if len(raw.Projects) > 0 {
		var walk func(n *exportNode, parent string)
		walk = func(n *exportNode, parent string) {
			it := n.Item
			it.ParentID = parent
			if it.RelatedIDs == nil {
				it.RelatedIDs = []string{}
			}
			if it.Tags == nil {
				it.Tags = []string{}
			}
			items = append(items, it)
			for _, ch := range n.Children {
				walk(ch, it.ID)
			}
		}
		for _, p := range raw.Projects {
			walk(p, "")
		}
	} else {
		items = raw.Items
	}
	if len(items) == 0 {
		return c.Status(fiber.StatusBadRequest).JSON(fiber.Map{"error": "no items found in import"})
	}
	sv.store.mu.Lock()
	sv.store.state.Items = items
	if raw.Sprints != nil {
		sv.store.state.Sprints = raw.Sprints
	}
	if raw.Releases != nil {
		sv.store.state.Releases = raw.Releases
	}
	if raw.Comments != nil {
		sv.store.state.Comments = raw.Comments
	}
	sv.store.addLogLocked(currentUser(c), "import", "system", "", "", fmt.Sprintf("Imported %d items", len(items)))
	sv.store.persistLocked()
	sv.store.mu.Unlock()
	return c.JSON(fiber.Map{"imported": len(items)})
}

// ---------------------------------------------------------------------------
// main
// ---------------------------------------------------------------------------

func main() {
	addr := ":8080"
	if v := os.Getenv("PORT"); v != "" {
		addr = ":" + v
	}
	sv := &Server{store: NewStore(), sessions: NewSessions(), metrics: NewAPIMetrics()}

	app := fiber.New(fiber.Config{AppName: "myFlow", DisableStartupMessage: true, BodyLimit: 32 * 1024 * 1024})
	app.Use(recover.New())
	app.Use(sv.metrics.middleware) // time + count every /api call

	api := app.Group("/api")
	api.Post("/login", sv.handleLogin)

	auth := api.Group("", sv.authRequired)
	auth.Post("/logout", sv.handleLogout)
	auth.Get("/me", sv.handleMe)
	auth.Get("/state", sv.handleState)
	auth.Get("/logs", sv.handleLogs)
	auth.Get("/server", sv.handleServerInfo)
	auth.Get("/metrics", sv.handleMetrics)
	auth.Get("/export", sv.handleExport)
	auth.Post("/import", sv.handleImport)
	auth.Get("/users", sv.handleUsers)
	auth.Post("/users", sv.createUser)
	auth.Post("/types", sv.createType)
	auth.Post("/comments", sv.createComment)
	auth.Put("/comments/:id", sv.updateComment)
	auth.Delete("/comments/:id", sv.deleteComment)
	auth.Post("/items", sv.createItem)
	auth.Post("/items/reorder", sv.reorderItems)
	auth.Put("/items/:id", sv.updateItem)
	auth.Delete("/items/:id", sv.deleteItem)
	auth.Post("/sprints", sv.upsertSprint)
	auth.Post("/releases", sv.upsertRelease)

	app.Get("/", func(c *fiber.Ctx) error { return c.SendFile("index.html") })

	log.Printf("myFlow v%s (Fiber + Gob) on http://localhost%s  (login: %s / %s)", appVersion, addr, defaultAdminEmail, defaultAdminPassword)
	if err := app.Listen(addr); err != nil {
		log.Fatal(err)
	}
}
