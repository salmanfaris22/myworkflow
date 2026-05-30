package controller

import (
	"net/http"
	"path/filepath"

	apperr "myflow/backend/internal/errors"
	"myflow/backend/internal/middleware"
	"myflow/backend/internal/pkg/httpx"
	"myflow/backend/internal/service"
)

type AttachmentController struct {
	Att *service.AttachmentService
}

func (c *AttachmentController) List(w http.ResponseWriter, r *http.Request) {
	itemID := r.URL.Query().Get("itemId")
	list, err := c.Att.List(r.Context(), itemID)
	httpx.Write(w, http.StatusOK, list, err)
}

func (c *AttachmentController) Upload(w http.ResponseWriter, r *http.Request) {
	itemID := r.URL.Query().Get("itemId")
	if itemID == "" {
		httpx.Err(w, apperr.BadRequest("itemId required"))
		return
	}
	if err := r.ParseMultipartForm(c.Att.MaxBytes() + 1024); err != nil {
		httpx.Err(w, err)
		return
	}
	file, hdr, err := r.FormFile("file")
	if err != nil {
		httpx.Err(w, err)
		return
	}
	defer file.Close()
	att, err := c.Att.Upload(r.Context(), itemID, hdr.Filename, hdr.Header.Get("Content-Type"), hdr.Size, file, middleware.User(r))
	httpx.Write(w, http.StatusOK, att, err)
}

func (c *AttachmentController) Download(w http.ResponseWriter, r *http.Request) {
	id := urlParam(r, "id")
	att, path, err := c.Att.Open(r.Context(), id)
	if err != nil {
		httpx.Err(w, err)
		return
	}
	w.Header().Set("Content-Type", att.ContentType)
	w.Header().Set("Content-Disposition", "inline; filename="+filepath.Base(att.Filename))
	http.ServeFile(w, r, path)
}

func (c *AttachmentController) Delete(w http.ResponseWriter, r *http.Request) {
	id := urlParam(r, "id")
	err := c.Att.Delete(r.Context(), id, middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"ok": true}, err)
}
