package errors

import "net/http"

// Code is a stable machine-readable error identifier.
type Code string

const (
	CodeBadRequest       Code = "BAD_REQUEST"
	CodeUnauthorized     Code = "UNAUTHORIZED"
	CodeForbidden        Code = "FORBIDDEN"
	CodeNotFound         Code = "NOT_FOUND"
	CodeConflict         Code = "CONFLICT"
	CodeInternal         Code = "INTERNAL"
	CodeInvalidJSON      Code = "INVALID_JSON"
	CodeInvalidCreds     Code = "INVALID_CREDENTIALS"
)

// AppError is the shared application error type (maps to HTTP in delivery layer).
type AppError struct {
	Code    Code
	Message string
	Status  int
}

func (e *AppError) Error() string { return e.Message }

func New(code Code, message string, status int) *AppError {
	return &AppError{Code: code, Message: message, Status: status}
}

var (
	ErrBadRequest   = New(CodeBadRequest, "bad request", http.StatusBadRequest)
	ErrUnauthorized = New(CodeUnauthorized, "unauthorized", http.StatusUnauthorized)
	ErrNotFound     = New(CodeNotFound, "not found", http.StatusNotFound)
	ErrConflict     = New(CodeConflict, "conflict", http.StatusConflict)
	ErrInternal     = New(CodeInternal, "internal error", http.StatusInternalServerError)
)

func BadRequest(msg string) *AppError {
	if msg == "" {
		return ErrBadRequest
	}
	return New(CodeBadRequest, msg, http.StatusBadRequest)
}

func Unauthorized(msg string) *AppError {
	if msg == "" {
		return ErrUnauthorized
	}
	return New(CodeUnauthorized, msg, http.StatusUnauthorized)
}

func NotFound(msg string) *AppError {
	if msg == "" {
		return ErrNotFound
	}
	return New(CodeNotFound, msg, http.StatusNotFound)
}

func Conflict(msg string) *AppError {
	if msg == "" {
		return ErrConflict
	}
	return New(CodeConflict, msg, http.StatusConflict)
}

func InvalidCredentials() *AppError {
	return New(CodeInvalidCreds, "invalid credentials", http.StatusUnauthorized)
}
