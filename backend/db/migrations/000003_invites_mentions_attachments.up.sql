CREATE TABLE IF NOT EXISTS invites (
    token         TEXT PRIMARY KEY,
    email         TEXT NOT NULL DEFAULT '',
    role          TEXT NOT NULL DEFAULT 'member',
    created_by    TEXT NOT NULL REFERENCES users (email) ON DELETE CASCADE,
    expires_at    TIMESTAMPTZ NOT NULL,
    used_at       TIMESTAMPTZ,
    used_by       TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_invites_expires ON invites (expires_at);

CREATE TABLE IF NOT EXISTS chat_mentions (
    id              TEXT PRIMARY KEY,
    message_id      TEXT NOT NULL REFERENCES chat_messages (id) ON DELETE CASCADE,
    mentioned_email TEXT NOT NULL REFERENCES users (email) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    read_at         TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_chat_mentions_user ON chat_mentions (mentioned_email, read_at);

CREATE TABLE IF NOT EXISTS item_attachments (
    id            TEXT PRIMARY KEY,
    item_id       TEXT NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    filename      TEXT NOT NULL,
    content_type  TEXT NOT NULL DEFAULT 'application/octet-stream',
    size_bytes    BIGINT NOT NULL DEFAULT 0,
    storage_path  TEXT NOT NULL,
    uploaded_by   TEXT NOT NULL DEFAULT '',
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_attachments_item ON item_attachments (item_id);
