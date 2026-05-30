package postgres

import (
	"context"

	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres/sqlc"

	"golang.org/x/sync/errgroup"
)

func (s *Store) GetWorkspace(ctx context.Context) (model.Workspace, error) {
	var ws model.Workspace
	g, ctx := errgroup.WithContext(ctx)

	g.Go(func() error {
		rows, err := s.Q.ListItems(ctx)
		if err != nil {
			return err
		}
		ws.Items = make([]model.Item, len(rows))
		for i, r := range rows {
			ws.Items[i] = itemFromRow(r)
		}
		return nil
	})
	g.Go(func() error {
		rows, err := s.Q.ListSprints(ctx)
		if err != nil {
			return err
		}
		ws.Sprints = make([]model.Sprint, len(rows))
		for i, r := range rows {
			ws.Sprints[i] = sprintFromRow(r)
		}
		return nil
	})
	g.Go(func() error {
		rows, err := s.Q.ListReleases(ctx)
		if err != nil {
			return err
		}
		ws.Releases = make([]model.Release, len(rows))
		for i, r := range rows {
			ws.Releases[i] = releaseFromRow(r)
		}
		return nil
	})
	g.Go(func() error {
		rows, err := s.Q.ListUsers(ctx)
		if err != nil {
			return err
		}
		ws.Users = make([]model.User, len(rows))
		for i, r := range rows {
			ws.Users[i] = userFromRow(r)
		}
		return nil
	})
	g.Go(func() error {
		rows, err := s.Q.ListItemTypes(ctx)
		if err != nil {
			return err
		}
		ws.Types = make([]model.ItemType, len(rows))
		for i, r := range rows {
			ws.Types[i] = typeFromRow(r)
		}
		return nil
	})
	g.Go(func() error {
		rows, err := s.Q.ListComments(ctx)
		if err != nil {
			return err
		}
		ws.Comments = make([]model.Comment, len(rows))
		for i, r := range rows {
			ws.Comments[i] = commentFromRow(r)
		}
		return nil
	})

	if err := g.Wait(); err != nil {
		return model.Workspace{}, err
	}
	return ws, nil
}

func (s *Store) ListLogs(ctx context.Context) ([]model.LogEntry, error) {
	rows, err := s.Q.ListLogs(ctx, s.MaxLogRows())
	if err != nil {
		return nil, err
	}
	out := make([]model.LogEntry, len(rows))
	for i, r := range rows {
		out[i] = logFromRow(r)
	}
	return out, nil
}

func (s *Store) ListLogsPaged(ctx context.Context, limit, offset int) ([]model.LogEntry, error) {
	rows, err := s.Q.ListLogsPaged(ctx, sqlc.ListLogsPagedParams{
		Limit:  int32(limit),
		Offset: int32(offset),
	})
	if err != nil {
		return nil, err
	}
	out := make([]model.LogEntry, len(rows))
	for i, r := range rows {
		out[i] = logFromRow(r)
	}
	return out, nil
}

func (s *Store) AddLog(ctx context.Context, q *sqlc.Queries, p sqlc.InsertLogParams) error {
	queries := s.Q
	if q != nil {
		queries = q
	}
	if err := queries.InsertLog(ctx, p); err != nil {
		return err
	}
	return queries.TrimLogs(ctx, s.MaxLogRows())
}
