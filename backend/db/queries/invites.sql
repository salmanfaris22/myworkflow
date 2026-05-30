-- name: InsertInvite :exec
INSERT INTO invites (token, email, role, created_by, expires_at)
VALUES ($1, $2, $3, $4, $5);

-- name: GetInvite :one
SELECT token, email, role, created_by, expires_at, used_at, used_by
FROM invites WHERE token = $1;

-- name: MarkInviteUsed :exec
UPDATE invites SET used_at = $2, used_by = $3 WHERE token = $1;

-- name: ListInvites :many
SELECT token, email, role, created_by, expires_at, used_at, used_by
FROM invites ORDER BY expires_at DESC;
