package service

import (
	"context"
	"time"

	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

type CommentService struct {
	store *postgres.Store
}

func NewCommentService(store *postgres.Store) *CommentService {
	return &CommentService{store: store}
}

func (s *CommentService) Create(ctx context.Context, in model.Comment, user string) (model.Comment, error) {
	in.ID = NewID()
	in.User = user
	in.Timestamp = time.Now().UTC().Format(time.RFC3339Nano)
	in.Resolved = false
	in.EditedAt = ""
	err := s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.InsertComment(ctx, sqlc.InsertCommentParams{
			ID: in.ID, ItemID: in.ItemID, ParentID: in.ParentID,
			UserEmail: user, Body: in.Text,
			CreatedAt: pgtypeNow(), EditedAt: pgtype.Timestamptz{}, Resolved: false,
		}); err != nil {
			return err
		}
		verb := "Commented"
		if in.ParentID != "" {
			verb = "Replied"
		}
		return s.store.AddLog(ctx, q, logParams(user, "comment", "item", in.ItemID, "", verb))
	})
	return in, err
}

func (s *CommentService) Update(ctx context.Context, id string, text *string, resolved *bool, user string) (model.Comment, error) {
	rows, err := s.store.Q.ListComments(ctx)
	if err != nil {
		return model.Comment{}, err
	}
	var found *sqlc.Comment
	for i := range rows {
		if rows[i].ID == id {
			found = &rows[i]
			break
		}
	}
	if found == nil {
		return model.Comment{}, errNotFound()
	}
	body := found.Body
	edited := found.EditedAt
	res := found.Resolved
	detail := "Edited comment"
	if text != nil {
		body = *text
		edited = pgtypeNow()
	}
	if resolved != nil {
		res = *resolved
		if *resolved {
			detail = "Resolved thread"
		} else {
			detail = "Reopened thread"
		}
	}
	err = s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.UpdateComment(ctx, sqlc.UpdateCommentParams{
			ID: id, Body: body, EditedAt: edited, Resolved: res,
		}); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(user, "comment", "item", found.ItemID, "", detail))
	})
	return model.Comment{
		ID: found.ID, ItemID: found.ItemID, ParentID: found.ParentID,
		User: user, Text: body, Resolved: res,
		Timestamp: found.CreatedAt.Time.UTC().Format(time.RFC3339Nano),
		EditedAt:  formatEdited(edited),
	}, err
}

func (s *CommentService) Delete(ctx context.Context, id, user string) error {
	return s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.DeleteCommentsByParentOrID(ctx, id); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(user, "comment", "item", "", "", "Deleted comment"))
	})
}

func pgtypeNow() pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: time.Now().UTC(), Valid: true}
}

func formatEdited(t pgtype.Timestamptz) string {
	if !t.Valid {
		return ""
	}
	return t.Time.UTC().Format(time.RFC3339Nano)
}

func errNotFound() error { return &nfError{} }

type nfError struct{}

func (e *nfError) Error() string { return "not found" }
