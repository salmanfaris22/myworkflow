package service

import (
	"time"

	"myflow/backend/internal/lib/id"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

func NewID() string { return id.New() }

func NewSessionToken() string { return id.NewSessionToken() }

func NewLogID() string { return id.New() }

func LogParams(user, action, entity, entityID, title, details string) sqlc.InsertLogParams {
	return logParams(user, action, entity, entityID, title, details)
}

func logParams(user, action, entity, entityID, title, details string) sqlc.InsertLogParams {
	return sqlc.InsertLogParams{
		ID:        NewLogID(),
		CreatedAt: pgtype.Timestamptz{Time: time.Now().UTC(), Valid: true},
		UserEmail: user, Action: action, Entity: entity,
		EntityID: entityID, Title: title, Details: details,
	}
}
