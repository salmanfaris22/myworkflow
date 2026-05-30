package service

import (
	"context"
	"fmt"
	"time"

	"myflow/backend/internal/constants"
	"myflow/backend/internal/model"
	"myflow/backend/internal/realtime"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"
)

type ItemService struct {
	store *postgres.Store
	hub   *realtime.Hub
}

func NewItemService(store *postgres.Store, hub *realtime.Hub) *ItemService {
	return &ItemService{store: store, hub: hub}
}

func (s *ItemService) List(ctx context.Context, limit, offset int) ([]model.Item, error) {
	return s.store.ListItemsPaged(ctx, limit, offset)
}

func (s *ItemService) emit(action string) {
	if s.hub != nil {
		s.hub.Broadcast(realtime.Event{
			Type:    realtime.EventWorkspace,
			Payload: map[string]string{"action": action},
		})
	}
}

func (s *ItemService) Create(ctx context.Context, in model.Item, user string) (model.Item, error) {
	now := time.Now().UTC().Format(time.RFC3339)
	in.ID = NewID()
	in.CreatedDate = now
	in.UpdatedDate = now
	if in.Status == "" {
		in.Status = constants.StatusBacklog
	}
	if in.Priority == "" {
		in.Priority = constants.PriorityMedium
	}
	if in.RelatedIDs == nil {
		in.RelatedIDs = []string{}
	}
	if in.Tags == nil {
		in.Tags = []string{}
	}
	err := s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := s.store.InsertItem(ctx, q, in); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(user, "create", "item", in.ID, in.Title, fmt.Sprintf("Created %s", in.Type)))
	})
	if err == nil {
		s.emit("create")
	}
	return in, err
}

func (s *ItemService) Update(ctx context.Context, id string, in model.Item, user string) (model.Item, error) {
	old, err := s.store.GetItem(ctx, id)
	if err != nil {
		return model.Item{}, err
	}
	in.ID = id
	in.CreatedDate = old.CreatedDate
	in.UpdatedDate = time.Now().UTC().Format(time.RFC3339)
	if in.RelatedIDs == nil {
		in.RelatedIDs = []string{}
	}
	if in.Tags == nil {
		in.Tags = []string{}
	}
	err = s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := s.store.UpdateItem(ctx, q, in); err != nil {
			return err
		}
		details := "Updated"
		if old.Status != in.Status {
			details = fmt.Sprintf("Status %s → %s", old.Status, in.Status)
		} else if old.Progress != in.Progress {
			details = fmt.Sprintf("Progress %d%% → %d%%", old.Progress, in.Progress)
		}
		return s.store.AddLog(ctx, q, logParams(user, "update", "item", id, in.Title, details))
	})
	if err == nil {
		s.emit("update")
	}
	return in, err
}

func (s *ItemService) Reorder(ctx context.Context, updates []struct {
	ID, Status string
	Order      int
}, user string) error {
	err := s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		for _, u := range updates {
			it, err := s.store.GetItem(ctx, u.ID)
			if err != nil {
				continue
			}
			it.Order = u.Order
			if u.Status != "" {
				it.Status = u.Status
				if u.Status == constants.StatusDone {
					it.Progress = 100
				}
			}
			it.UpdatedDate = time.Now().UTC().Format(time.RFC3339)
			if err := s.store.UpdateItem(ctx, q, it); err != nil {
				return err
			}
		}
		return s.store.AddLog(ctx, q, logParams(user, "reorder", "item", "", "", fmt.Sprintf("Reordered %d item(s)", len(updates))))
	})
	if err == nil {
		s.emit("reorder")
	}
	return err
}

func (s *ItemService) Delete(ctx context.Context, id string, user string) (int, error) {
	ws, err := s.store.GetWorkspace(ctx)
	if err != nil {
		return 0, err
	}
	toDelete := map[string]bool{id: true}
	changed := true
	for changed {
		changed = false
		for _, it := range ws.Items {
			if !toDelete[it.ID] && toDelete[it.ParentID] {
				toDelete[it.ID] = true
				changed = true
			}
		}
	}
	ids := make([]string, 0, len(toDelete))
	var title string
	for idk := range toDelete {
		ids = append(ids, idk)
		if idk == id {
			for _, it := range ws.Items {
				if it.ID == id {
					title = it.Title
				}
			}
		}
	}
	for i := range ws.Items {
		if toDelete[ws.Items[i].ID] {
			continue
		}
		orig := ws.Items[i].RelatedIDs
		rel := orig[:0]
		for _, rid := range orig {
			if !toDelete[rid] {
				rel = append(rel, rid)
			}
		}
		if len(rel) != len(orig) {
			ws.Items[i].RelatedIDs = rel
			_ = s.store.UpdateItem(ctx, nil, ws.Items[i])
		}
	}
	err = s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := s.store.DeleteItemsByIDs(ctx, q, ids); err != nil {
			return err
		}
		return s.store.AddLog(ctx, q, logParams(user, "delete", "item", id, title, fmt.Sprintf("Deleted with %d descendant(s)", len(ids)-1)))
	})
	if err == nil {
		s.emit("delete")
	}
	return len(ids), err
}
