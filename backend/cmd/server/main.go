// myFlow API — MVC + Repository + PostgreSQL (pgx/sqlc), net/http + chi.
package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"time"

	"myflow/backend/internal/bootstrap"
	"myflow/backend/internal/config"
	"myflow/backend/internal/middleware"
	"myflow/backend/internal/pkg/applog"
	"myflow/backend/internal/realtime"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/router"

	"github.com/joho/godotenv"
)

func main() {
	_ = godotenv.Load()

	cfg, err := config.Load()
	if err != nil {
		log.Fatal(err)
	}

	ctx := context.Background()
	store, err := postgres.NewStore(ctx, cfg)
	if err != nil {
		log.Fatal(err)
	}
	defer store.Close()

	if err := bootstrap.EnsureAdmin(ctx, store, cfg); err != nil {
		log.Fatal("bootstrap:", err)
	}

	appLog, err := applog.New(cfg.Logs.AppLogPath)
	if err != nil {
		log.Fatal("app.log:", err)
	}
	defer appLog.Close()
	appLog.Event("server started on " + cfg.Addr())

	metrics := middleware.NewMetrics()
	accessLog := middleware.NewAccessLog(appLog, metrics)
	hub := realtime.NewHub()
	static := os.Getenv("MYFLOW_STATIC_DIR")
	if static == "" {
		static = cfg.Server.StaticDir
	}

	srv := &http.Server{
		Addr:         cfg.Addr(),
		Handler:      router.New(router.Deps{Cfg: cfg, Store: store, Hub: hub, AccessLog: accessLog, Static: static}),
		ReadTimeout:  time.Duration(cfg.Server.ReadTimeoutSec) * time.Second,
		WriteTimeout: time.Duration(cfg.Server.WriteTimeoutSec) * time.Second,
	}

	log.Printf("%s v%s on http://%s (postgres, app.log: %s, login: %s / %s)",
		cfg.App.Name, cfg.App.Version, cfg.Addr(), cfg.Logs.AppLogPath,
		cfg.Auth.DefaultAdminEmail, cfg.Auth.DefaultAdminPassword)

	if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatal(err)
	}
}
