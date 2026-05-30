package postgres

import (
	"context"
)

type TableSize struct {
	Table string `json:"table"`
	Bytes int64  `json:"bytes"`
}

type StorageStats struct {
	Engine        string         `json:"engine"`
	DatabaseBytes int64          `json:"databaseBytes"`
	Tables        []TableSize    `json:"tables"`
	PoolTotal     int32          `json:"poolTotalConns"`
	PoolIdle      int32          `json:"poolIdleConns"`
	PoolAcquired  int32          `json:"poolAcquiredConns"`
	PoolMax       int32          `json:"poolMaxConns"`
}

func (s *Store) StorageStats(ctx context.Context) (StorageStats, error) {
	out := StorageStats{Engine: "postgresql"}
	if err := s.Pool.QueryRow(ctx, `SELECT pg_database_size(current_database())`).Scan(&out.DatabaseBytes); err != nil {
		return out, err
	}

	tables := []string{"users", "items", "sprints", "releases", "item_types", "comments", "activity_logs", "sessions", "chat_messages", "chat_read_state"}
	for _, name := range tables {
		var bytes int64
		err := s.Pool.QueryRow(ctx,
			`SELECT pg_total_relation_size($1::regclass)`, name,
		).Scan(&bytes)
		if err != nil {
			continue
		}
		out.Tables = append(out.Tables, TableSize{Table: name, Bytes: bytes})
	}

	st := s.Pool.Stat()
	out.PoolTotal = st.TotalConns()
	out.PoolIdle = st.IdleConns()
	out.PoolAcquired = st.AcquiredConns()
	out.PoolMax = st.MaxConns()
	return out, nil
}
