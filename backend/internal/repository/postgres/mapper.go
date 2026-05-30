package postgres

import (
	"encoding/json"
	"time"

	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

func tsFormat(t pgtype.Timestamptz) string {
	if !t.Valid {
		return ""
	}
	return t.Time.UTC().Format(time.RFC3339)
}

func tsFormatNano(t pgtype.Timestamptz) string {
	if !t.Valid {
		return ""
	}
	return t.Time.UTC().Format(time.RFC3339Nano)
}

func mustJSONIDs(ids []string) []byte {
	if ids == nil {
		ids = []string{}
	}
	b, _ := json.Marshal(ids)
	return b
}

func parseJSONIDs(b []byte) []string {
	if len(b) == 0 {
		return []string{}
	}
	var ids []string
	if json.Unmarshal(b, &ids) != nil {
		return []string{}
	}
	return ids
}

func itemFromRow(r sqlc.Item) model.Item {
	return model.Item{
		ID:          r.ID,
		Type:        r.Type,
		Title:       r.Title,
		Description: r.Description,
		ParentID:    r.ParentID,
		Status:      r.Status,
		Priority:    r.Priority,
		Assignee:    r.Assignee,
		DueDate:     r.DueDate,
		CreatedDate: tsFormat(r.CreatedAt),
		UpdatedDate: tsFormat(r.UpdatedAt),
		Progress:    int(r.Progress),
		RelatedIDs:  parseJSONIDs(r.RelatedIds),
		SprintID:    r.SprintID,
		ReleaseID:   r.ReleaseID,
		Tags:        parseJSONIDs(r.Tags),
		Order:       int(r.SortOrder),
	}
}

func sprintFromRow(r sqlc.Sprint) model.Sprint {
	return model.Sprint{
		ID: r.ID, Name: r.Name, Goal: r.Goal,
		StartDate: r.StartDate, EndDate: r.EndDate,
		State: r.State, ProjectID: r.ProjectID,
	}
}

func releaseFromRow(r sqlc.Release) model.Release {
	return model.Release{
		ID: r.ID, Name: r.Name, Date: r.Date,
		ProjectID: r.ProjectID, Notes: r.Notes,
	}
}

func userFromRow(r sqlc.User) model.User {
	return model.User{
		Email: r.Email, Name: r.Name, Role: r.Role,
		PasswordHash: r.PasswordHash,
		CreatedDate:  tsFormat(r.CreatedAt),
	}
}

func typeFromRow(r sqlc.ItemType) model.ItemType {
	return model.ItemType{Name: r.Name, Color: r.Color, Icon: r.Icon}
}

func commentFromRow(r sqlc.Comment) model.Comment {
	return model.Comment{
		ID: r.ID, ItemID: r.ItemID, ParentID: r.ParentID,
		User: r.UserEmail, Text: r.Body,
		Timestamp: tsFormatNano(r.CreatedAt),
		EditedAt:  tsFormatNano(r.EditedAt),
		Resolved:  r.Resolved,
	}
}

func logFromRow(r sqlc.ActivityLog) model.LogEntry {
	return model.LogEntry{
		ID: r.ID, Timestamp: tsFormatNano(r.CreatedAt),
		User: r.UserEmail, Action: r.Action, Entity: r.Entity,
		EntityID: r.EntityID, Title: r.Title, Details: r.Details,
	}
}

func pgNow() pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: time.Now().UTC(), Valid: true}
}

func pgTime(t time.Time) pgtype.Timestamptz {
	return pgtype.Timestamptz{Time: t.UTC(), Valid: true}
}

func pgTimePtr(s string) pgtype.Timestamptz {
	if s == "" {
		return pgtype.Timestamptz{}
	}
	t, err := time.Parse(time.RFC3339Nano, s)
	if err != nil {
		t, err = time.Parse(time.RFC3339, s)
	}
	if err != nil {
		return pgtype.Timestamptz{}
	}
	return pgtype.Timestamptz{Time: t.UTC(), Valid: true}
}
