package service

import (
	"context"
	"errors"
	"fmt"

	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5"
)

type WorkspaceService struct {
	store *postgres.Store
}

func NewWorkspaceService(store *postgres.Store) *WorkspaceService {
	return &WorkspaceService{store: store}
}

func (s *WorkspaceService) GetState(ctx context.Context) (model.Workspace, error) {
	return s.store.GetWorkspace(ctx)
}

func (s *WorkspaceService) ListLogs(ctx context.Context) ([]model.LogEntry, error) {
	return s.store.ListLogs(ctx)
}

func (s *WorkspaceService) ListLogsPaged(ctx context.Context, limit, offset int) ([]model.LogEntry, error) {
	return s.store.ListLogsPaged(ctx, limit, offset)
}

func (s *WorkspaceService) UpsertSprint(ctx context.Context, sp model.Sprint, user string) error {
	return s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.UpsertSprint(ctx, sqlc.UpsertSprintParams{
			ID: sp.ID, Name: sp.Name, Goal: sp.Goal,
			StartDate: sp.StartDate, EndDate: sp.EndDate,
			State: sp.State, ProjectID: sp.ProjectID,
		}); err != nil {
			return err
		}
		action := "update"
		if sp.ID != "" {
			action = "update"
		}
		return s.store.AddLog(ctx, q, logParams(user, action, "sprint", sp.ID, sp.Name, "Updated sprint"))
	})
}

func (s *WorkspaceService) DeleteSprint(ctx context.Context, id, user string) error {
	return s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.ClearItemsSprint(ctx, id); err != nil {
			return err
		}
		if err := q.DeleteSprint(ctx, id); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(user, "delete", "sprint", id, "", "Deleted sprint"))
	})
}

func (s *WorkspaceService) UpsertRelease(ctx context.Context, rel model.Release, user string) error {
	return s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.UpsertRelease(ctx, sqlc.UpsertReleaseParams{
			ID: rel.ID, Name: rel.Name, Date: rel.Date,
			ProjectID: rel.ProjectID, Notes: rel.Notes,
		}); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(user, "update", "release", rel.ID, rel.Name, "Updated release"))
	})
}

func (s *WorkspaceService) CreateItemType(ctx context.Context, t model.ItemType, user string) error {
	_, err := s.store.Q.GetItemTypeByName(ctx, t.Name)
	if err == nil {
		return fmt.Errorf("type exists")
	}
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return err
	}
	return s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.InsertItemType(ctx, sqlc.InsertItemTypeParams{Name: t.Name, Color: t.Color, Icon: t.Icon}); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(user, "create", "type", t.Name, t.Name, "Added custom type"))
	})
}

func (s *WorkspaceService) CreateUser(ctx context.Context, u model.User, password string, hasher func(string) (string, error), actor string) error {
	_, err := s.store.GetUserByEmail(ctx, u.Email)
	if err == nil {
		return fmt.Errorf("user exists")
	}
	hash, err := hasher(password)
	if err != nil {
		return err
	}
	u.PasswordHash = hash
	return s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := s.store.InsertUser(ctx, u); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(actor, "create", "user", u.Email, u.Name, "Added user ("+u.Role+")"))
	})
}

func (s *WorkspaceService) ListUsers(ctx context.Context) ([]model.User, error) {
	rows, err := s.store.Q.ListUsers(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]model.User, len(rows))
	for i, r := range rows {
		out[i] = model.User{
			Email: r.Email, Name: r.Name, Role: r.Role,
			CreatedDate: r.CreatedAt.Time.Format("2006-01-02T15:04:05Z07:00"),
		}
	}
	return out, nil
}
