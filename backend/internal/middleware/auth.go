package middleware

import (
	"context"
	"net/http"
	"strings"

	"myflow/backend/internal/constants"
	"myflow/backend/internal/service"
)

type ctxKey string

const UserKey ctxKey = "user"

func Auth(auth *service.AuthService) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			tok := bearer(r)
			user, ok := auth.ValidateToken(r.Context(), tok)
			if !ok {
				http.Error(w, `{"error":"unauthorized"}`, http.StatusUnauthorized)
				return
			}
			ctx := context.WithValue(r.Context(), UserKey, user)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

func User(r *http.Request) string {
	if u, ok := r.Context().Value(UserKey).(string); ok {
		return u
	}
	return ""
}

func Bearer(r *http.Request) string {
	return bearer(r)
}

func bearer(r *http.Request) string {
	h := r.Header.Get("Authorization")
	if len(h) > len(constants.BearerPrefix) && strings.HasPrefix(h, constants.BearerPrefix) {
		return h[len(constants.BearerPrefix):]
	}
	return ""
}
