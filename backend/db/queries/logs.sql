-- name: ListLogs :many
SELECT id, created_at, user_email, action, entity, entity_id, title, details
FROM activity_logs
ORDER BY created_at DESC
LIMIT $1;

-- name: ListLogsPaged :many
SELECT id, created_at, user_email, action, entity, entity_id, title, details
FROM activity_logs
ORDER BY created_at DESC
LIMIT $1 OFFSET $2;

-- name: InsertLog :exec
INSERT INTO activity_logs (id, created_at, user_email, action, entity, entity_id, title, details)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: CountLogs :one
SELECT count(*)::bigint FROM activity_logs;

-- name: TrimLogs :exec
DELETE FROM activity_logs
WHERE id NOT IN (
    SELECT id FROM activity_logs ORDER BY created_at DESC LIMIT $1
);
