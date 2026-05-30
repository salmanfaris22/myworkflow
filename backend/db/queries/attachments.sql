-- name: InsertAttachment :exec
INSERT INTO item_attachments (id, item_id, filename, content_type, size_bytes, storage_path, uploaded_by, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8);

-- name: ListAttachmentsByItem :many
SELECT id, item_id, filename, content_type, size_bytes, storage_path, uploaded_by, created_at
FROM item_attachments WHERE item_id = $1 ORDER BY created_at;

-- name: GetAttachment :one
SELECT id, item_id, filename, content_type, size_bytes, storage_path, uploaded_by, created_at
FROM item_attachments WHERE id = $1;

-- name: DeleteAttachment :exec
DELETE FROM item_attachments WHERE id = $1;
