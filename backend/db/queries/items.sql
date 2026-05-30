-- name: ListItems :many
SELECT id, type, title, description, parent_id, status, priority, assignee, due_date,
       progress, related_ids, sprint_id, release_id, tags, sort_order, created_at, updated_at
FROM items
ORDER BY sort_order, title;

-- name: ListItemsPaged :many
SELECT id, type, title, description, parent_id, status, priority, assignee, due_date,
       progress, related_ids, sprint_id, release_id, tags, sort_order, created_at, updated_at
FROM items
ORDER BY sort_order, title
LIMIT $1 OFFSET $2;

-- name: GetItem :one
SELECT id, type, title, description, parent_id, status, priority, assignee, due_date,
       progress, related_ids, sprint_id, release_id, tags, sort_order, created_at, updated_at
FROM items
WHERE id = $1;

-- name: InsertItem :exec
INSERT INTO items (
    id, type, title, description, parent_id, status, priority, assignee, due_date,
    progress, related_ids, sprint_id, release_id, tags, sort_order, created_at, updated_at
) VALUES (
    $1, $2, $3, $4, $5, $6, $7, $8, $9,
    $10, $11, $12, $13, $14, $15, $16, $17
);

-- name: UpdateItem :exec
UPDATE items SET
    type = $2, title = $3, description = $4, parent_id = $5, status = $6, priority = $7,
    assignee = $8, due_date = $9, progress = $10, related_ids = $11, sprint_id = $12,
    release_id = $13, tags = $14, sort_order = $15, updated_at = $16
WHERE id = $1;

-- name: DeleteItem :exec
DELETE FROM items WHERE id = $1;

-- name: DeleteItemsByIDs :exec
DELETE FROM items WHERE id = ANY($1::text[]);

-- name: ReplaceAllItems :exec
DELETE FROM items;

-- name: CountItems :one
SELECT count(*)::bigint FROM items;
