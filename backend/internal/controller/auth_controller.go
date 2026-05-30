package controller

import (
	"net/http"

	"myflow/backend/internal/middleware"
	"myflow/backend/internal/pkg/httpx"
	"myflow/backend/internal/service"
)

type AuthController struct {
	Auth *service.AuthService
}

func (c *AuthController) Login(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := httpx.Decode(r, &req); err != nil {
		httpx.Err(w, err)
		return
	}
	tok, user, err := c.Auth.Login(r.Context(), req.Email, req.Password)
	if err != nil {
		httpx.Err(w, err)
		return
	}
	httpx.OK(w, map[string]any{"token": tok, "user": user})
}

func (c *AuthController) Logout(w http.ResponseWriter, r *http.Request) {
	_ = c.Auth.Logout(r.Context(), middleware.Bearer(r))
	httpx.OK(w, map[string]any{"ok": true})
}

func (c *AuthController) Me(w http.ResponseWriter, r *http.Request) {
	u, err := c.Auth.Me(r.Context(), middleware.User(r))
	if err != nil {
		httpx.Err(w, err)
		return
	}
	httpx.OK(w, u)
}
