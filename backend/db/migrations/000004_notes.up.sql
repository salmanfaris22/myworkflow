CREATE TABLE IF NOT EXISTS notes (
    id         TEXT PRIMARY KEY,
    user_email TEXT NOT NULL REFERENCES users (email) ON DELETE CASCADE,
    section    TEXT NOT NULL DEFAULT 'notes',
    title      TEXT NOT NULL DEFAULT '',
    body       TEXT NOT NULL DEFAULT '',
    pinned     BOOLEAN NOT NULL DEFAULT false,
    secret     BOOLEAN NOT NULL DEFAULT false,
    remind_at  TIMESTAMPTZ,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notes_user ON notes (user_email, section, sort_order);
