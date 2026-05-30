package postgres

import (
	"context"
	"time"

	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres/sqlc"
)

func (s *Store) GetUserByEmail(ctx context.Context, email string) (model.User, error) {
	r, err := s.Q.GetUserByEmail(ctx, email)
	if err != nil {
		return model.User{}, err
	}
	return userFromRow(r), nil
}

func (s *Store) CreateSession(ctx context.Context, token, email string, expires time.Time) error {
	_ = s.Q.DeleteExpiredSessions(ctx)
	return s.Q.InsertSession(ctx, sqlc.InsertSessionParams{
		Token: token, UserEmail: email, ExpiresAt: pgTime(expires),
	})
}

func (s *Store) GetSessionUser(ctx context.Context, token string) (string, bool) {
	r, err := s.Q.GetSession(ctx, token)
	if err != nil {
		return "", false
	}
	return r.UserEmail, true
}

func (s *Store) DeleteSession(ctx context.Context, token string) error {
	return s.Q.DeleteSession(ctx, token)
}

func (s *Store) CountActiveSessions(ctx context.Context) (int64, error) {
	return s.Q.CountActiveSessions(ctx)
}

func (s *Store) InsertUser(ctx context.Context, u model.User) error {
	return s.Q.InsertUser(ctx, sqlc.InsertUserParams{
		Email: u.Email, Name: u.Name, Role: u.Role,
		PasswordHash: u.PasswordHash, CreatedAt: pgNow(),
	})
}
