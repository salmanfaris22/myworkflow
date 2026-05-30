package controller

import (
	"net/http"

	apperr "myflow/backend/internal/errors"
	"myflow/backend/internal/middleware"
	"myflow/backend/internal/pkg/httpx"
	"myflow/backend/internal/service"
)

type InviteController struct {
	Invites *service.InviteService
}

func (c *InviteController) Create(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Email string `json:"email"`
		Role  string `json:"role"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	inv, err := c.Invites.Create(r.Context(), in.Email, in.Role, middleware.User(r))
	httpx.Write(w, http.StatusOK, inv, err)
}

func (c *InviteController) List(w http.ResponseWriter, r *http.Request) {
	list, err := c.Invites.List(r.Context())
	httpx.Write(w, http.StatusOK, list, err)
}

func (c *InviteController) Register(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Token    string `json:"token"`
		Email    string `json:"email"`
		Name     string `json:"name"`
		Password string `json:"password"`
	}
	if err := httpx.Decode(r, &in); err != nil || in.Token == "" || in.Email == "" || in.Password == "" {
		httpx.Err(w, apperr.BadRequest("token, email, password required"))
		return
	}
	u, err := c.Invites.Register(r.Context(), in.Token, in.Email, in.Name, in.Password)
	httpx.Write(w, http.StatusOK, u, err)
}
