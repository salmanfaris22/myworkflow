-- name: ListItemTypes :many
SELECT name, color, icon FROM item_types ORDER BY name;

-- name: InsertItemType :exec
INSERT INTO item_types (name, color, icon) VALUES ($1, $2, $3);

-- name: GetItemTypeByName :one
SELECT name, color, icon FROM item_types WHERE name = $1;
