-- name: GetUserByEmail :one
SELECT email, name, role, password_hash, created_at
FROM users
WHERE email = $1;

-- name: ListUsers :many
SELECT email, name, role, password_hash, created_at
FROM users
ORDER BY email;

-- name: InsertUser :exec
INSERT INTO users (email, name, role, password_hash, created_at)
VALUES ($1, $2, $3, $4, $5);

-- name: CountUsers :one
SELECT count(*)::bigint FROM users;
