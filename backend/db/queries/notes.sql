-- name: ListNotesByUser :many
SELECT id, user_email, section, title, body, pinned, secret, remind_at, sort_order, created_at, updated_at
FROM notes
WHERE user_email = $1
ORDER BY pinned DESC, sort_order, created_at;

-- name: InsertNote :exec
INSERT INTO notes (id, user_email, section, title, body, pinned, secret, remind_at, sort_order, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11);

-- name: UpdateNote :exec
UPDATE notes
SET section = $3, title = $4, body = $5, pinned = $6, secret = $7, remind_at = $8, sort_order = $9, updated_at = $10
WHERE id = $1 AND user_email = $2;

-- name: DeleteNote :exec
DELETE FROM notes WHERE id = $1 AND user_email = $2;
