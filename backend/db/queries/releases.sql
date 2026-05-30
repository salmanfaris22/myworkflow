-- name: ListReleases :many
SELECT id, name, date, project_id, notes
FROM releases
ORDER BY date;

-- name: UpsertRelease :exec
INSERT INTO releases (id, name, date, project_id, notes)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    date = EXCLUDED.date,
    project_id = EXCLUDED.project_id,
    notes = EXCLUDED.notes;

-- name: DeleteAllReleases :exec
DELETE FROM releases;
