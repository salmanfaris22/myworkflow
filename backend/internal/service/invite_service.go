package service

import (
	"context"
	"fmt"
	"time"

	"myflow/backend/internal/config"
	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

type InviteService struct {
	store *postgres.Store
	cfg   *config.Config
}

func NewInviteService(store *postgres.Store, cfg *config.Config) *InviteService {
	return &InviteService{store: store, cfg: cfg}
}

func (s *InviteService) Create(ctx context.Context, email, role, actor string) (model.Invite, error) {
	if role == "" {
		role = "member"
	}
	tok := NewSessionToken()
	exp := time.Now().UTC().Add(7 * 24 * time.Hour)
	err := s.store.Q.InsertInvite(ctx, sqlc.InsertInviteParams{
		Token: tok, Email: email, Role: role, CreatedBy: actor,
		ExpiresAt: pgtype.Timestamptz{Time: exp, Valid: true},
	})
	if err != nil {
		return model.Invite{}, err
	}
	_ = s.store.AddLog(ctx, nil, logParams(actor, "invite", "user", tok, email, "Created invite"))
	return model.Invite{
		Token: tok, Email: email, Role: role, CreatedBy: actor,
		ExpiresAt: exp.Format(time.RFC3339Nano),
	}, nil
}

func (s *InviteService) List(ctx context.Context) ([]model.Invite, error) {
	rows, err := s.store.Q.ListInvites(ctx)
	if err != nil {
		return nil, err
	}
	out := make([]model.Invite, len(rows))
	for i, r := range rows {
		out[i] = inviteFromRow(r)
	}
	return out, nil
}

func (s *InviteService) Register(ctx context.Context, token, email, name, password string) (model.User, error) {
	inv, err := s.store.Q.GetInvite(ctx, token)
	if err != nil {
		return model.User{}, fmt.Errorf("invalid invite")
	}
	if inv.UsedAt.Valid {
		return model.User{}, fmt.Errorf("invite already used")
	}
	if inv.ExpiresAt.Valid && inv.ExpiresAt.Time.Before(time.Now().UTC()) {
		return model.User{}, fmt.Errorf("invite expired")
	}
	if inv.Email != "" && inv.Email != email {
		return model.User{}, fmt.Errorf("email does not match invite")
	}
	_, err = s.store.GetUserByEmail(ctx, email)
	if err == nil {
		return model.User{}, fmt.Errorf("user exists")
	}
	hash, err := passwordHasher{}.Hash(password)
	if err != nil {
		return model.User{}, err
	}
	u := model.User{Email: email, Name: name, Role: inv.Role, PasswordHash: hash}
	err = s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := s.store.InsertUser(ctx, u); err != nil {
			return err
		}
		return q.MarkInviteUsed(ctx, sqlc.MarkInviteUsedParams{
			Token: token, UsedAt: pgtype.Timestamptz{Time: time.Now().UTC(), Valid: true}, UsedBy: email,
		})
	})
	if err != nil {
		return model.User{}, err
	}
	u.PasswordHash = ""
	return u, nil
}

func inviteFromRow(r sqlc.Invite) model.Invite {
	inv := model.Invite{
		Token: r.Token, Email: r.Email, Role: r.Role, CreatedBy: r.CreatedBy,
	}
	if r.ExpiresAt.Valid {
		inv.ExpiresAt = r.ExpiresAt.Time.UTC().Format(time.RFC3339Nano)
	}
	if r.UsedAt.Valid {
		inv.UsedAt = r.UsedAt.Time.UTC().Format(time.RFC3339Nano)
	}
	inv.UsedBy = r.UsedBy
	return inv
}
