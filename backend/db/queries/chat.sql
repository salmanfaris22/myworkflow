-- name: InsertChatMessage :exec
INSERT INTO chat_messages (id, channel_type, channel_key, sender_email, body, created_at)
VALUES ($1, $2, $3, $4, $5, $6);

-- name: ListChatMessages :many
SELECT id, channel_type, channel_key, sender_email, body, created_at
FROM chat_messages
WHERE channel_type = $1 AND channel_key = $2
ORDER BY created_at ASC
LIMIT $3;

-- name: ListChatMessagesAfter :many
SELECT id, channel_type, channel_key, sender_email, body, created_at
FROM chat_messages
WHERE channel_type = $1 AND channel_key = $2 AND created_at > $3
ORDER BY created_at ASC
LIMIT $4;

-- name: GetChatReadState :one
SELECT user_email, channel_type, channel_key, last_read_at
FROM chat_read_state
WHERE user_email = $1 AND channel_type = $2 AND channel_key = $3;

-- name: UpsertChatReadState :exec
INSERT INTO chat_read_state (user_email, channel_type, channel_key, last_read_at)
VALUES ($1, $2, $3, $4)
ON CONFLICT (user_email, channel_type, channel_key)
DO UPDATE SET last_read_at = EXCLUDED.last_read_at;

-- name: CountUnreadInChannel :one
SELECT COUNT(*)::bigint
FROM chat_messages cm
LEFT JOIN chat_read_state crs
  ON crs.user_email = $1 AND crs.channel_type = cm.channel_type AND crs.channel_key = cm.channel_key
WHERE cm.channel_type = $2 AND cm.channel_key = $3
  AND cm.sender_email != $1
  AND cm.created_at > COALESCE(crs.last_read_at, TIMESTAMPTZ 'epoch');

-- name: ListDMChannelKeysForUser :many
SELECT DISTINCT channel_key
FROM chat_messages
WHERE channel_type = 'dm'
  AND channel_key LIKE '%' || $1::text || '%';

-- name: GetLatestChatMessageInChannel :one
SELECT id, channel_type, channel_key, sender_email, body, created_at
FROM chat_messages
WHERE channel_type = $1 AND channel_key = $2
ORDER BY created_at DESC
LIMIT 1;

-- name: DeleteAllChatMessages :exec
DELETE FROM chat_messages;

-- name: DeleteAllChatReadState :exec
DELETE FROM chat_read_state;
