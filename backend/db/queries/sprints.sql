-- name: ListSprints :many
SELECT id, name, goal, start_date, end_date, state, project_id
FROM sprints
ORDER BY start_date;

-- name: UpsertSprint :exec
INSERT INTO sprints (id, name, goal, start_date, end_date, state, project_id)
VALUES ($1, $2, $3, $4, $5, $6, $7)
ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    goal = EXCLUDED.goal,
    start_date = EXCLUDED.start_date,
    end_date = EXCLUDED.end_date,
    state = EXCLUDED.state,
    project_id = EXCLUDED.project_id;

-- name: DeleteSprint :exec
DELETE FROM sprints
WHERE id = $1;

-- name: ClearItemsSprint :exec
UPDATE items SET sprint_id = '' WHERE sprint_id = $1;

-- name: DeleteAllSprints :exec
DELETE FROM sprints;
