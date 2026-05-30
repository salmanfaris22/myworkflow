package service

import (
	"context"
	"time"

	"myflow/backend/internal/config"
	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres"
	"golang.org/x/crypto/bcrypt"
)

type AuthService struct {
	store  *postgres.Store
	cfg    *config.Config
	hasher passwordHasher
}

type passwordHasher struct{}

func (passwordHasher) Hash(pw string) (string, error) {
	b, err := bcrypt.GenerateFromPassword([]byte(pw), bcrypt.DefaultCost)
	return string(b), err
}

func (passwordHasher) Compare(hash, pw string) error {
	return bcrypt.CompareHashAndPassword([]byte(hash), []byte(pw))
}

func NewAuthService(store *postgres.Store, cfg *config.Config) *AuthService {
	return &AuthService{store: store, cfg: cfg, hasher: passwordHasher{}}
}

func (s *AuthService) Login(ctx context.Context, email, password string) (string, model.User, error) {
	u, err := s.store.GetUserByEmail(ctx, email)
	if err != nil || s.hasher.Compare(u.PasswordHash, password) != nil {
		return "", model.User{}, errInvalidCreds()
	}
	tok := NewSessionToken()
	exp := time.Now().UTC().Add(s.cfg.SessionTTL())
	if err := s.store.CreateSession(ctx, tok, email, exp); err != nil {
		return "", model.User{}, err
	}
	_ = s.store.AddLog(ctx, nil, logParams(email, "login", "auth", "", "", "Signed in"))
	return tok, u, nil
}

func (s *AuthService) Logout(ctx context.Context, token string) error {
	return s.store.DeleteSession(ctx, token)
}

func (s *AuthService) Me(ctx context.Context, email string) (model.User, error) {
	return s.store.GetUserByEmail(ctx, email)
}

func (s *AuthService) ValidateToken(ctx context.Context, token string) (string, bool) {
	return s.store.GetSessionUser(ctx, token)
}

func (s *AuthService) HashPassword(pw string) (string, error) {
	return s.hasher.Hash(pw)
}

func errInvalidCreds() error {
	return &authError{msg: "invalid credentials"}
}

type authError struct{ msg string }

func (e *authError) Error() string { return e.msg }
