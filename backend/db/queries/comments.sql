-- name: ListComments :many
SELECT id, item_id, parent_id, user_email, body, created_at, edited_at, resolved
FROM comments
ORDER BY created_at;

-- name: InsertComment :exec
INSERT INTO comments (id, item_id, parent_id, user_email, body, created_at, edited_at, resolved)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: UpdateComment :exec
UPDATE comments SET body = $2, edited_at = $3, resolved = $4 WHERE id = $1;

-- name: DeleteComment :exec
DELETE FROM comments WHERE id = $1;

-- name: DeleteCommentsByItemIDs :exec
DELETE FROM comments WHERE item_id = ANY($1::text[]);

-- name: DeleteCommentsByParentOrID :exec
DELETE FROM comments WHERE id = $1 OR parent_id = $1;

-- name: DeleteAllComments :exec
DELETE FROM comments;
