package bootstrap

import (
	"context"

	"myflow/backend/internal/config"
	"myflow/backend/internal/constants"
	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres"

	"golang.org/x/crypto/bcrypt"
)

// EnsureAdmin creates the default admin account when the database has no users.
// Workspace data (projects, tasks, sprints, etc.) is not seeded — starts empty.
func EnsureAdmin(ctx context.Context, store *postgres.Store, cfg *config.Config) error {
	n, err := store.Q.CountUsers(ctx)
	if err != nil {
		return err
	}
	if n > 0 {
		return nil
	}

	hash, err := bcrypt.GenerateFromPassword([]byte(cfg.Auth.DefaultAdminPassword), bcrypt.DefaultCost)
	if err != nil {
		return err
	}

	return store.InsertUser(ctx, model.User{
		Email:        cfg.Auth.DefaultAdminEmail,
		Name:         "Admin",
		Role:         constants.RoleAdmin,
		PasswordHash: string(hash),
	})
}
