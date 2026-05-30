package audit

import (
	"time"

	"myflow/backend/internal/constants"
	"myflow/backend/internal/core/domain"
	"myflow/backend/internal/lib/id"
)

// Append adds a log entry and trims the ring buffer.
func Append(logs *[]domain.LogEntry, user, action, entity, entityID, title, details string) {
	*logs = append(*logs, domain.LogEntry{
		ID:        id.New(),
		Timestamp: time.Now().Format(time.RFC3339Nano),
		User:      user, Action: action, Entity: entity,
		EntityID: entityID, Title: title, Details: details,
	})
	if len(*logs) > constants.MaxLogRows {
		*logs = (*logs)[len(*logs)-constants.MaxLogRows:]
	}
}
