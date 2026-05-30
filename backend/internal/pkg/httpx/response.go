package httpx

import (
	"encoding/json"
	"errors"
	"net/http"

	apperr "myflow/backend/internal/errors"
)

func JSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func Write(w http.ResponseWriter, status int, v any, err error) {
	if err != nil {
		Err(w, err)
		return
	}
	JSON(w, status, v)
}

func OK(w http.ResponseWriter, v any) {
	JSON(w, http.StatusOK, v)
}

func Err(w http.ResponseWriter, err error) {
	if err == nil {
		return
	}
	var ae *apperr.AppError
	if errors.As(err, &ae) {
		JSON(w, ae.Status, map[string]any{"error": ae.Message, "code": ae.Code})
		return
	}
	msg := err.Error()
	switch msg {
	case "not found":
		JSON(w, http.StatusNotFound, map[string]any{"error": msg})
	case "invalid credentials":
		JSON(w, http.StatusUnauthorized, map[string]any{"error": msg})
	case "user exists", "type exists":
		JSON(w, http.StatusConflict, map[string]any{"error": msg})
	default:
		JSON(w, http.StatusInternalServerError, map[string]any{"error": "internal error"})
	}
}

func Decode(r *http.Request, dst any) error {
	if r.Body == nil {
		return apperr.ErrBadRequest
	}
	defer r.Body.Close()
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		return apperr.BadRequest("bad request")
	}
	return nil
}
