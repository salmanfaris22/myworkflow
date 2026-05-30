-- name: InsertChatMention :exec
INSERT INTO chat_mentions (id, message_id, mentioned_email, created_at)
VALUES ($1, $2, $3, $4);

-- name: CountUnreadMentions :one
SELECT COUNT(*)::bigint FROM chat_mentions
WHERE mentioned_email = $1 AND read_at IS NULL;

-- name: MarkMentionsReadForUser :exec
UPDATE chat_mentions SET read_at = $2
WHERE mentioned_email = $1 AND read_at IS NULL;

-- name: ListUnreadMentions :many
SELECT id, message_id, mentioned_email, created_at, read_at
FROM chat_mentions
WHERE mentioned_email = $1 AND read_at IS NULL
ORDER BY created_at DESC
LIMIT $2;
