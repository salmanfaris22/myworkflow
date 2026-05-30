package id

import (
	"crypto/rand"
	"encoding/hex"
)

// New returns a random 16-byte hex identifier.
func New() string {
	b := make([]byte, 8)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// NewSessionToken returns a longer token for auth sessions.
func NewSessionToken() string {
	return New() + New()
}
