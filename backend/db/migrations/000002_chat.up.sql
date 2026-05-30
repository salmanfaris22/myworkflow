CREATE TABLE IF NOT EXISTS chat_messages (
    id           TEXT PRIMARY KEY,
    channel_type TEXT NOT NULL CHECK (channel_type IN ('global', 'dm')),
    channel_key  TEXT NOT NULL,
    sender_email TEXT NOT NULL REFERENCES users (email) ON DELETE CASCADE,
    body         TEXT NOT NULL,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_chat_messages_channel ON chat_messages (channel_type, channel_key, created_at);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender ON chat_messages (sender_email);

CREATE TABLE IF NOT EXISTS chat_read_state (
    user_email   TEXT NOT NULL REFERENCES users (email) ON DELETE CASCADE,
    channel_type TEXT NOT NULL,
    channel_key  TEXT NOT NULL,
    last_read_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (user_email, channel_type, channel_key)
);
