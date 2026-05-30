package controller

import (
	"context"
	"net/http"
	"os"
	"runtime"
	"strconv"
	"time"

	"myflow/backend/internal/config"
	"myflow/backend/internal/constants"
	apperr "myflow/backend/internal/errors"
	"myflow/backend/internal/middleware"
	"myflow/backend/internal/model"
	"myflow/backend/internal/pkg/applog"
	"myflow/backend/internal/pkg/httpx"
	"myflow/backend/internal/realtime"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/service"
)

type urlParamKey string

func WithURLParam(ctx context.Context, key, val string) context.Context {
	return context.WithValue(ctx, urlParamKey(key), val)
}

func urlParam(r *http.Request, key string) string {
	if v := r.Context().Value(urlParamKey(key)); v != nil {
		if s, ok := v.(string); ok {
			return s
		}
	}
	return ""
}

type WorkspaceController struct {
	Cfg       *config.Config
	Store     *postgres.Store
	WS        *service.WorkspaceService
	Items     *service.ItemService
	Comments  *service.CommentService
	Auth      *service.AuthService
	ExportSvc *service.ExportService
	Metrics   *middleware.Metrics
	AppLog    *applog.Logger
	Hub       *realtime.Hub
	Started   time.Time
}

func (c *WorkspaceController) GetState(w http.ResponseWriter, r *http.Request) {
	st, err := c.WS.GetState(r.Context())
	httpx.Write(w, http.StatusOK, st, err)
}

func (c *WorkspaceController) GetLogs(w http.ResponseWriter, r *http.Request) {
	maxRows := c.Cfg.Logs.MaxRows
	if maxRows <= 0 {
		maxRows = constants.MaxLogRows
	}
	limit, offset := httpx.PageParams(r, maxRows, maxRows)
	logs, err := c.WS.ListLogsPaged(r.Context(), limit, offset)
	httpx.Write(w, http.StatusOK, logs, err)
}

func (c *WorkspaceController) ListItems(w http.ResponseWriter, r *http.Request) {
	limit, offset := httpx.PageParams(r, 100, 500)
	items, err := c.Items.List(r.Context(), limit, offset)
	httpx.Write(w, http.StatusOK, items, err)
}

func (c *WorkspaceController) MetricsSnapshot(w http.ResponseWriter, r *http.Request) {
	httpx.OK(w, c.Metrics.Snapshot())
}

func (c *WorkspaceController) ServerInfo(w http.ResponseWriter, r *http.Request) {
	ctx := r.Context()
	ws, _ := c.WS.GetState(ctx)
	logs, _ := c.WS.ListLogs(ctx)
	sessions, _ := c.Store.CountActiveSessions(ctx)
	storage, storageErr := c.Store.StorageStats(ctx)
	dbOK := c.Store.Pool.Ping(ctx) == nil
	var appLogBytes int64
	if c.AppLog != nil {
		appLogBytes, _ = c.AppLog.FileSize()
	}
	var ms runtime.MemStats
	runtime.ReadMemStats(&ms)
	host, _ := os.Hostname()

	status := "online"
	if !dbOK {
		status = "degraded"
	}
	if storageErr != nil {
		status = "degraded"
	}

	wsClients := 0
	var wsUsers []string
	if c.Hub != nil {
		wsClients = c.Hub.ClientCount()
		wsUsers = c.Hub.ConnectedEmails()
	}

	httpx.OK(w, map[string]any{
		"app": c.Cfg.App.Name, "version": c.Cfg.App.Version,
		"goVersion": runtime.Version(), "os": runtime.GOOS, "arch": runtime.GOARCH,
		"hostname": host, "pid": os.Getpid(),
		"startedAt": c.Started.Format(time.RFC3339),
		"uptimeSeconds": int(time.Since(c.Started).Seconds()),
		"now": time.Now().Format(time.RFC3339Nano),
		"numGoroutine": runtime.NumGoroutine(), "numCPU": runtime.NumCPU(),
		"allocBytes": ms.Alloc, "sysBytes": ms.Sys,
		"activeSessions": sessions,
		"status": status,
		"dbConnected": dbOK,
		"counts": map[string]int{
			"items": len(ws.Items), "sprints": len(ws.Sprints), "releases": len(ws.Releases),
			"users": len(ws.Users), "comments": len(ws.Comments), "logs": len(logs),
		},
		"storage": map[string]any{
			"engine":            storage.Engine,
			"databaseBytes":     storage.DatabaseBytes,
			"tables":            storage.Tables,
			"poolTotalConns":    storage.PoolTotal,
			"poolIdleConns":     storage.PoolIdle,
			"poolAcquiredConns": storage.PoolAcquired,
			"poolMaxConns":      storage.PoolMax,
		},
		"appLog": map[string]any{
			"path":  c.Cfg.Logs.AppLogPath,
			"bytes": appLogBytes,
		},
		"websocket": map[string]any{
			"connectedClients": wsClients,
			"connectedUsers":   wsUsers,
		},
	})
}

func (c *WorkspaceController) AppLogTail(w http.ResponseWriter, r *http.Request) {
	if c.AppLog == nil {
		httpx.OK(w, map[string]any{"entries": []any{}, "path": ""})
		return
	}
	q := r.URL.Query().Get("q")
	limit := 200
	if v := r.URL.Query().Get("limit"); v != "" {
		if n, err := strconv.Atoi(v); err == nil {
			limit = n
		}
	}
	entries, err := c.AppLog.Tail(q, limit)
	if err != nil {
		httpx.Err(w, err)
		return
	}
	httpx.OK(w, map[string]any{
		"path":    c.AppLog.Path(),
		"entries": entries,
		"filter":  q,
	})
}

func (c *WorkspaceController) CreateItem(w http.ResponseWriter, r *http.Request) {
	var in model.Item
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	out, err := c.Items.Create(r.Context(), in, middleware.User(r))
	httpx.Write(w, http.StatusOK, out, err)
}

func (c *WorkspaceController) UpdateItem(w http.ResponseWriter, r *http.Request) {
	id := urlParam(r, "id")
	var in model.Item
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	out, err := c.Items.Update(r.Context(), id, in, middleware.User(r))
	httpx.Write(w, http.StatusOK, out, err)
}

func (c *WorkspaceController) ReorderItems(w http.ResponseWriter, r *http.Request) {
	var req []struct {
		ID, Status string
		Order      int
	}
	if err := httpx.Decode(r, &req); err != nil {
		httpx.Err(w, err)
		return
	}
	updates := make([]struct {
		ID, Status string
		Order      int
	}, len(req))
	for i, x := range req {
		updates[i] = struct {
			ID, Status string
			Order      int
		}{x.ID, x.Status, x.Order}
	}
	err := c.Items.Reorder(r.Context(), updates, middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"ok": true}, err)
}

func (c *WorkspaceController) DeleteItem(w http.ResponseWriter, r *http.Request) {
	n, err := c.Items.Delete(r.Context(), urlParam(r, "id"), middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"deleted": n}, err)
}

func (c *WorkspaceController) CreateComment(w http.ResponseWriter, r *http.Request) {
	var in model.Comment
	if err := httpx.Decode(r, &in); err != nil || in.ItemID == "" || in.Text == "" {
		httpx.Err(w, apperr.BadRequest("itemId and text required"))
		return
	}
	out, err := c.Comments.Create(r.Context(), in, middleware.User(r))
	httpx.Write(w, http.StatusOK, out, err)
}

func (c *WorkspaceController) UpdateComment(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Text     *string `json:"text"`
		Resolved *bool   `json:"resolved"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	out, err := c.Comments.Update(r.Context(), urlParam(r, "id"), in.Text, in.Resolved, middleware.User(r))
	httpx.Write(w, http.StatusOK, out, err)
}

func (c *WorkspaceController) DeleteComment(w http.ResponseWriter, r *http.Request) {
	err := c.Comments.Delete(r.Context(), urlParam(r, "id"), middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"ok": true}, err)
}

func (c *WorkspaceController) UpsertSprint(w http.ResponseWriter, r *http.Request) {
	var in model.Sprint
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	if in.ID == "" {
		in.ID = service.NewID()
	}
	err := c.WS.UpsertSprint(r.Context(), in, middleware.User(r))
	httpx.Write(w, http.StatusOK, in, err)
}

func (c *WorkspaceController) DeleteSprint(w http.ResponseWriter, r *http.Request) {
	err := c.WS.DeleteSprint(r.Context(), urlParam(r, "id"), middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"ok": true}, err)
}

func (c *WorkspaceController) UpsertRelease(w http.ResponseWriter, r *http.Request) {
	var in model.Release
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	if in.ID == "" {
		in.ID = service.NewID()
	}
	err := c.WS.UpsertRelease(r.Context(), in, middleware.User(r))
	httpx.Write(w, http.StatusOK, in, err)
}

func (c *WorkspaceController) ListUsers(w http.ResponseWriter, r *http.Request) {
	users, err := c.WS.ListUsers(r.Context())
	httpx.Write(w, http.StatusOK, users, err)
}

func (c *WorkspaceController) CreateUser(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email, Name, Role, Password string
	}
	if err := httpx.Decode(r, &req); err != nil || req.Email == "" || req.Password == "" {
		httpx.Err(w, apperr.BadRequest("email and password required"))
		return
	}
	if req.Role == "" {
		req.Role = "member"
	}
	u := model.User{Email: req.Email, Name: req.Name, Role: req.Role}
	err := c.WS.CreateUser(r.Context(), u, req.Password, c.Auth.HashPassword, middleware.User(r))
	httpx.Write(w, http.StatusOK, u, err)
}

func (c *WorkspaceController) CreateType(w http.ResponseWriter, r *http.Request) {
	var in model.ItemType
	if err := httpx.Decode(r, &in); err != nil || in.Name == "" {
		httpx.Err(w, apperr.BadRequest("name required"))
		return
	}
	if in.Color == "" {
		in.Color = "#64748b"
	}
	if in.Icon == "" {
		in.Icon = "FiTag"
	}
	err := c.WS.CreateItemType(r.Context(), in, middleware.User(r))
	httpx.Write(w, http.StatusOK, in, err)
}

func (c *WorkspaceController) ExportJSON(w http.ResponseWriter, r *http.Request) {
	data, filename, err := c.ExportSvc.Build(r.Context(), r.URL.Query().Get("project"), middleware.User(r))
	if err != nil {
		httpx.Err(w, err)
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Content-Disposition", "attachment; filename="+filename)
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(data)
}

func (c *WorkspaceController) Import(w http.ResponseWriter, r *http.Request) {
	var raw service.ImportPayload
	if err := httpx.Decode(r, &raw); err != nil {
		httpx.Err(w, apperr.BadRequest("invalid JSON"))
		return
	}
	n, err := c.ExportSvc.Import(r.Context(), raw, middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"imported": n}, err)
}
