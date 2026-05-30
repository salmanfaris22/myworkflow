package postgres

import (
	"context"
	"fmt"
	"time"

	"myflow/backend/internal/config"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgxpool"
)

// Store is the PostgreSQL repository root (sqlc + pgxpool).
type Store struct {
	Pool *pgxpool.Pool
	Q    *sqlc.Queries
	cfg  *config.Config
}

func NewStore(ctx context.Context, cfg *config.Config) (*Store, error) {
	poolCfg, err := pgxpool.ParseConfig(cfg.Database.URL)
	if err != nil {
		return nil, err
	}
	poolCfg.MaxConns = cfg.Database.MaxConns
	poolCfg.MinConns = cfg.Database.MinConns
	if cfg.Database.MaxConnLifetimeMin > 0 {
		poolCfg.MaxConnLifetime = time.Duration(cfg.Database.MaxConnLifetimeMin) * time.Minute
	}
	if cfg.Database.HealthCheckPeriodSec > 0 {
		poolCfg.HealthCheckPeriod = time.Duration(cfg.Database.HealthCheckPeriodSec) * time.Second
	}

	pool, err := pgxpool.NewWithConfig(ctx, poolCfg)
	if err != nil {
		return nil, err
	}
	if err := pool.Ping(ctx); err != nil {
		pool.Close()
		return nil, fmt.Errorf("database ping: %w", err)
	}
	return &Store{Pool: pool, Q: sqlc.New(pool), cfg: cfg}, nil
}

func (s *Store) Close() {
	s.Pool.Close()
}

func (s *Store) WithTx(ctx context.Context, fn func(q *sqlc.Queries) error) error {
	tx, err := s.Pool.Begin(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback(ctx)
	q := s.Q.WithTx(tx)
	if err := fn(q); err != nil {
		return err
	}
	return tx.Commit(ctx)
}

func (s *Store) MaxLogRows() int32 {
	if s.cfg.Logs.MaxRows <= 0 {
		return 8000
	}
	return int32(s.cfg.Logs.MaxRows)
}
