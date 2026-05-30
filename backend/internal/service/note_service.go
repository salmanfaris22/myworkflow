package service

import (
	"context"
	"time"

	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

type NoteService struct {
	store *postgres.Store
}

func NewNoteService(store *postgres.Store) *NoteService {
	return &NoteService{store: store}
}

func tsString(t pgtype.Timestamptz) string {
	if !t.Valid {
		return ""
	}
	return t.Time.UTC().Format(time.RFC3339Nano)
}

func tsParse(s string) pgtype.Timestamptz {
	if s == "" {
		return pgtype.Timestamptz{}
	}
	t, err := time.Parse(time.RFC3339Nano, s)
	if err != nil {
		t, err = time.Parse(time.RFC3339, s)
	}
	if err != nil {
		return pgtype.Timestamptz{}
	}
	return pgtype.Timestamptz{Time: t.UTC(), Valid: true}
}

func noteFromRow(r sqlc.Note) model.Note {
	return model.Note{
		ID: r.ID, User: r.UserEmail, Section: r.Section,
		Title: r.Title, Body: r.Body, Pinned: r.Pinned, Secret: r.Secret,
		RemindAt: tsString(r.RemindAt), Order: int(r.SortOrder),
		CreatedAt: tsString(r.CreatedAt), UpdatedAt: tsString(r.UpdatedAt),
	}
}

func (s *NoteService) List(ctx context.Context, user string) ([]model.Note, error) {
	rows, err := s.store.Q.ListNotesByUser(ctx, user)
	if err != nil {
		return nil, err
	}
	out := make([]model.Note, len(rows))
	for i, r := range rows {
		out[i] = noteFromRow(r)
	}
	return out, nil
}

func (s *NoteService) Create(ctx context.Context, in model.Note, user string) (model.Note, error) {
	in.ID = NewID()
	in.User = user
	now := time.Now().UTC().Format(time.RFC3339Nano)
	in.CreatedAt = now
	in.UpdatedAt = now
	if in.Section == "" {
		in.Section = "notes"
	}
	err := s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		return q.InsertNote(ctx, sqlc.InsertNoteParams{
			ID: in.ID, UserEmail: user, Section: in.Section,
			Title: in.Title, Body: in.Body, Pinned: in.Pinned, Secret: in.Secret,
			RemindAt: tsParse(in.RemindAt), SortOrder: int32(in.Order),
			CreatedAt: tsParse(now), UpdatedAt: tsParse(now),
		})
	})
	return in, err
}

func (s *NoteService) Update(ctx context.Context, in model.Note, user string) (model.Note, error) {
	in.User = user
	in.UpdatedAt = time.Now().UTC().Format(time.RFC3339Nano)
	if in.Section == "" {
		in.Section = "notes"
	}
	err := s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		return q.UpdateNote(ctx, sqlc.UpdateNoteParams{
			ID: in.ID, UserEmail: user, Section: in.Section,
			Title: in.Title, Body: in.Body, Pinned: in.Pinned, Secret: in.Secret,
			RemindAt: tsParse(in.RemindAt), SortOrder: int32(in.Order),
			UpdatedAt: tsParse(in.UpdatedAt),
		})
	})
	return in, err
}

func (s *NoteService) Delete(ctx context.Context, id, user string) error {
	return s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		return q.DeleteNote(ctx, sqlc.DeleteNoteParams{ID: id, UserEmail: user})
	})
}
