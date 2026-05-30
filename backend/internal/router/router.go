package router

import (
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"

	"myflow/backend/internal/config"
	"myflow/backend/internal/controller"
	"myflow/backend/internal/middleware"
	"myflow/backend/internal/pkg/httpx"
	"myflow/backend/internal/realtime"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/service"

	"github.com/go-chi/chi/v5"
	chimw "github.com/go-chi/chi/v5/middleware"
	"github.com/go-chi/cors"
)

type Deps struct {
	Cfg       *config.Config
	Store     *postgres.Store
	Hub       *realtime.Hub
	AccessLog *middleware.AccessLog
	Static    string
}

func New(d Deps) http.Handler {
	r := chi.NewRouter()
	r.Use(chimw.Recoverer)
	r.Use(chimw.RealIP)
	r.Use(chimw.RequestID)
	corsOpts := cors.Options{
		AllowedMethods:   []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		AllowCredentials: true,
		MaxAge:           300,
		AllowOriginFunc: func(_ *http.Request, origin string) bool {
			return d.Cfg.CORS.OriginAllowed(origin)
		},
	}
	r.Use(cors.Handler(corsOpts))

	authSvc := service.NewAuthService(d.Store, d.Cfg)
	wsSvc := service.NewWorkspaceService(d.Store)
	itemSvc := service.NewItemService(d.Store, d.Hub)
	commentSvc := service.NewCommentService(d.Store)
	chatSvc := service.NewChatService(d.Store, d.Hub)
	exportSvc := service.NewExportService(d.Store, d.Cfg)
	inviteSvc := service.NewInviteService(d.Store, d.Cfg)
	attSvc := service.NewAttachmentService(d.Store, d.Cfg, d.Hub)
	noteSvc := service.NewNoteService(d.Store)

	authC := &controller.AuthController{Auth: authSvc}
	chatC := &controller.ChatController{Chat: chatSvc, WS: wsSvc}
	inviteC := &controller.InviteController{Invites: inviteSvc}
	attC := &controller.AttachmentController{Att: attSvc}
	noteC := &controller.NoteController{Notes: noteSvc}
	wsC := &controller.WorkspaceController{
		Cfg: d.Cfg, Store: d.Store, WS: wsSvc, Items: itemSvc,
		Comments: commentSvc, Auth: authSvc, ExportSvc: exportSvc,
		Metrics: d.AccessLog.Metrics(), AppLog: d.AccessLog.Log(), Hub: d.Hub, Started: time.Now(),
	}

	r.Group(func(pub chi.Router) {
		pub.Get("/api/ws", func(w http.ResponseWriter, r *http.Request) {
			realtime.ServeWS(d.Hub, authSvc.ValidateToken, w, r)
		})
	})

	r.Group(func(pub chi.Router) {
		pub.Use(d.AccessLog.Handler)
		pub.Get("/api/health", func(w http.ResponseWriter, r *http.Request) {
			httpx.OK(w, map[string]string{"status": "ok"})
		})
		pub.Post("/api/login", authC.Login)
		pub.Post("/api/register", inviteC.Register)
	})

	r.Route("/api", func(api chi.Router) {
		api.Use(middleware.Auth(authSvc))
		api.Use(d.AccessLog.Handler)
		api.Post("/logout", authC.Logout)
		api.Get("/me", authC.Me)
		api.Get("/state", wsC.GetState)
		api.Get("/logs", wsC.GetLogs)
		api.Get("/server", wsC.ServerInfo)
		api.Get("/metrics", wsC.MetricsSnapshot)
		api.Get("/app-log", wsC.AppLogTail)
		api.Get("/export", wsC.ExportJSON)
		api.Post("/import", wsC.Import)
		api.Get("/users", wsC.ListUsers)
		api.Post("/users", wsC.CreateUser)
		api.Post("/types", wsC.CreateType)
		api.Post("/comments", wsC.CreateComment)
		api.Put("/comments/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			wsC.UpdateComment(w, r)
		})
		api.Delete("/comments/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			wsC.DeleteComment(w, r)
		})
		api.Get("/items", wsC.ListItems)
		api.Post("/items", wsC.CreateItem)
		api.Post("/items/reorder", wsC.ReorderItems)
		api.Put("/items/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			wsC.UpdateItem(w, r)
		})
		api.Delete("/items/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			wsC.DeleteItem(w, r)
		})
		api.Post("/sprints", wsC.UpsertSprint)
		api.Delete("/sprints/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			wsC.DeleteSprint(w, r)
		})
		api.Post("/releases", wsC.UpsertRelease)

		api.Get("/notes", noteC.List)
		api.Post("/notes", noteC.Create)
		api.Put("/notes/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			noteC.Update(w, r)
		})
		api.Delete("/notes/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			noteC.Delete(w, r)
		})

		api.Get("/chat/messages", chatC.ListMessages)
		api.Post("/chat/messages", chatC.SendMessage)
		api.Post("/chat/read", chatC.MarkRead)
		api.Get("/chat/unread", chatC.Unread)
		api.Get("/chat/threads", chatC.Threads)

		api.Get("/invites", inviteC.List)
		api.Post("/invites", inviteC.Create)

		api.Get("/attachments", attC.List)
		api.Post("/attachments", attC.Upload)
		api.Get("/attachments/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			attC.Download(w, r)
		})
		api.Delete("/attachments/{id}", func(w http.ResponseWriter, r *http.Request) {
			r = r.WithContext(controller.WithURLParam(r.Context(), "id", chi.URLParam(r, "id")))
			attC.Delete(w, r)
		})
	})

	static := d.Static
	if static == "" {
		static = d.Cfg.Server.StaticDir
	}
	if static != "" {
		if st, err := os.Stat(static); err == nil && st.IsDir() {
			fs := http.FileServer(http.Dir(static))
			r.Get("/*", func(w http.ResponseWriter, r *http.Request) {
				if strings.HasPrefix(r.URL.Path, "/api") {
					http.NotFound(w, r)
					return
				}
				path := filepath.Join(static, filepath.Clean("/"+strings.TrimPrefix(r.URL.Path, "/")))
				if _, err := os.Stat(path); os.IsNotExist(err) {
					http.ServeFile(w, r, filepath.Join(static, "index.html"))
					return
				}
				fs.ServeHTTP(w, r)
			})
		}
	}

	return r
}
