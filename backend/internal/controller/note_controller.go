package controller

import (
	"net/http"

	"myflow/backend/internal/middleware"
	"myflow/backend/internal/model"
	"myflow/backend/internal/pkg/httpx"
	"myflow/backend/internal/service"
)

type NoteController struct {
	Notes *service.NoteService
}

func (c *NoteController) List(w http.ResponseWriter, r *http.Request) {
	list, err := c.Notes.List(r.Context(), middleware.User(r))
	httpx.Write(w, http.StatusOK, list, err)
}

func (c *NoteController) Create(w http.ResponseWriter, r *http.Request) {
	var in model.Note
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	out, err := c.Notes.Create(r.Context(), in, middleware.User(r))
	httpx.Write(w, http.StatusOK, out, err)
}

func (c *NoteController) Update(w http.ResponseWriter, r *http.Request) {
	var in model.Note
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	in.ID = urlParam(r, "id")
	out, err := c.Notes.Update(r.Context(), in, middleware.User(r))
	httpx.Write(w, http.StatusOK, out, err)
}

func (c *NoteController) Delete(w http.ResponseWriter, r *http.Request) {
	err := c.Notes.Delete(r.Context(), urlParam(r, "id"), middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"ok": true}, err)
}
