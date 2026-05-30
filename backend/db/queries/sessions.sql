-- name: InsertSession :exec
INSERT INTO sessions (token, user_email, expires_at) VALUES ($1, $2, $3);

-- name: GetSession :one
SELECT token, user_email, expires_at
FROM sessions
WHERE token = $1 AND expires_at > now();

-- name: DeleteSession :exec
DELETE FROM sessions WHERE token = $1;

-- name: DeleteExpiredSessions :exec
DELETE FROM sessions WHERE expires_at <= now();

-- name: CountActiveSessions :one
SELECT count(*)::bigint FROM sessions WHERE expires_at > now();
