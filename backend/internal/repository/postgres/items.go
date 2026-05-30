package postgres

import (
	"context"
	"time"

	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres/sqlc"
)

func (s *Store) InsertItem(ctx context.Context, q *sqlc.Queries, it model.Item) error {
	queries := s.Q
	if q != nil {
		queries = q
	}
	now := pgNow()
	return queries.InsertItem(ctx, sqlc.InsertItemParams{
		ID: it.ID, Type: it.Type, Title: it.Title, Description: it.Description,
		ParentID: it.ParentID, Status: it.Status, Priority: it.Priority,
		Assignee: it.Assignee, DueDate: it.DueDate, Progress: int32(it.Progress),
		RelatedIds: mustJSONIDs(it.RelatedIDs), SprintID: it.SprintID, ReleaseID: it.ReleaseID,
		Tags: mustJSONIDs(it.Tags), SortOrder: int32(it.Order),
		CreatedAt: now, UpdatedAt: now,
	})
}

func (s *Store) UpdateItem(ctx context.Context, q *sqlc.Queries, it model.Item) error {
	queries := s.Q
	if q != nil {
		queries = q
	}
	return queries.UpdateItem(ctx, sqlc.UpdateItemParams{
		ID: it.ID, Type: it.Type, Title: it.Title, Description: it.Description,
		ParentID: it.ParentID, Status: it.Status, Priority: it.Priority,
		Assignee: it.Assignee, DueDate: it.DueDate, Progress: int32(it.Progress),
		RelatedIds: mustJSONIDs(it.RelatedIDs), SprintID: it.SprintID, ReleaseID: it.ReleaseID,
		Tags: mustJSONIDs(it.Tags), SortOrder: int32(it.Order),
		UpdatedAt: pgNow(),
	})
}

func (s *Store) ListItemsPaged(ctx context.Context, limit, offset int) ([]model.Item, error) {
	rows, err := s.Q.ListItemsPaged(ctx, sqlc.ListItemsPagedParams{
		Limit:  int32(limit),
		Offset: int32(offset),
	})
	if err != nil {
		return nil, err
	}
	out := make([]model.Item, len(rows))
	for i, r := range rows {
		out[i] = itemFromRow(r)
	}
	return out, nil
}

func (s *Store) GetItem(ctx context.Context, id string) (model.Item, error) {
	r, err := s.Q.GetItem(ctx, id)
	if err != nil {
		return model.Item{}, err
	}
	return itemFromRow(r), nil
}

func (s *Store) DeleteItemsByIDs(ctx context.Context, q *sqlc.Queries, ids []string) error {
	queries := s.Q
	if q != nil {
		queries = q
	}
	if len(ids) == 0 {
		return nil
	}
	if err := queries.DeleteCommentsByItemIDs(ctx, ids); err != nil {
		return err
	}
	return queries.DeleteItemsByIDs(ctx, ids)
}

func (s *Store) ReplaceWorkspaceItems(ctx context.Context, items []model.Item) error {
	return s.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.DeleteAllComments(ctx); err != nil {
			return err
		}
		if err := q.ReplaceAllItems(ctx); err != nil {
			return err
		}
		for _, it := range items {
			if err := s.InsertItem(ctx, q, it); err != nil {
				return err
			}
		}
		return nil
	})
}

func ParseItemTimes(it *model.Item) {
	if it.CreatedDate == "" {
		it.CreatedDate = time.Now().UTC().Format(time.RFC3339)
	}
	if it.UpdatedDate == "" {
		it.UpdatedDate = it.CreatedDate
	}
}
