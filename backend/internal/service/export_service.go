package service

import (
	"context"
	"encoding/json"
	"fmt"
	"sort"
	"time"

	"myflow/backend/internal/config"
	"myflow/backend/internal/constants"
	"myflow/backend/internal/model"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

type ExportService struct {
	store *postgres.Store
	cfg   *config.Config
}

func NewExportService(store *postgres.Store, cfg *config.Config) *ExportService {
	return &ExportService{store: store, cfg: cfg}
}

type ImportPayload struct {
	Projects []*model.ExportNode `json:"projects"`
	Items    []model.Item        `json:"items"`
	Sprints  []model.Sprint      `json:"sprints"`
	Releases []model.Release     `json:"releases"`
	Comments []model.Comment     `json:"comments"`
}

func (s *ExportService) Build(ctx context.Context, projectID, user string) ([]byte, string, error) {
	ws, err := s.store.GetWorkspace(ctx)
	if err != nil {
		return nil, "", err
	}
	logs, _ := s.store.ListLogs(ctx)

	childrenOf := map[string][]model.Item{}
	for _, it := range ws.Items {
		childrenOf[it.ParentID] = append(childrenOf[it.ParentID], it)
	}
	sortItems := func(list []model.Item) {
		sort.Slice(list, func(i, j int) bool {
			if list[i].Order != list[j].Order {
				return list[i].Order < list[j].Order
			}
			return list[i].Title < list[j].Title
		})
	}
	var prog func(id string) int
	prog = func(id string) int {
		kids := childrenOf[id]
		if len(kids) == 0 {
			for _, it := range ws.Items {
				if it.ID == id {
					if it.Status == constants.StatusDone {
						return 100
					}
					return it.Progress
				}
			}
			return 0
		}
		sum := 0
		for _, k := range kids {
			sum += prog(k.ID)
		}
		return sum / len(kids)
	}
	included := map[string]bool{}
	var build func(it model.Item) *model.ExportNode
	build = func(it model.Item) *model.ExportNode {
		included[it.ID] = true
		it.Progress = prog(it.ID)
		n := &model.ExportNode{Item: it}
		kids := childrenOf[it.ID]
		sortItems(kids)
		for _, k := range kids {
			n.Children = append(n.Children, build(k))
		}
		return n
	}

	var doc model.ExportDoc
	doc.Meta.App = s.cfg.App.Name
	doc.Meta.Version = s.cfg.App.Version
	doc.Meta.ExportedAt = time.Now().Format(time.RFC3339)
	doc.Meta.ExportedBy = user
	doc.Summary.ItemsByType = map[string]int{}
	doc.Summary.ItemsByStatus = map[string]int{}
	doc.Summary.ItemsByPriority = map[string]int{}

	roots := childrenOf[""]
	sortItems(roots)
	if projectID != "" {
		filtered := roots[:0]
		for _, r := range roots {
			if r.ID == projectID {
				filtered = append(filtered, r)
			}
		}
		roots = filtered
		doc.Meta.Scope = "project:" + projectID
		doc.Meta.Description = "Single-project myFlow export."
	} else {
		doc.Meta.Scope = "workspace"
		doc.Meta.Description = "Full myFlow workspace export."
	}
	for _, r := range roots {
		doc.Projects = append(doc.Projects, build(r))
	}
	progSum := 0
	for _, r := range roots {
		progSum += prog(r.ID)
	}
	if len(roots) > 0 {
		doc.Summary.OverallProgress = progSum / len(roots)
	}
	for id := range included {
		for _, it := range ws.Items {
			if it.ID == id {
				doc.Summary.ItemsByType[it.Type]++
				doc.Summary.ItemsByStatus[it.Status]++
				doc.Summary.ItemsByPriority[it.Priority]++
			}
		}
	}
	for _, sp := range ws.Sprints {
		if projectID == "" || sp.ProjectID == projectID {
			doc.Sprints = append(doc.Sprints, sp)
		}
	}
	for _, rel := range ws.Releases {
		if projectID == "" || rel.ProjectID == projectID {
			doc.Releases = append(doc.Releases, rel)
		}
	}
	for _, cm := range ws.Comments {
		if projectID == "" || included[cm.ItemID] {
			doc.Comments = append(doc.Comments, cm)
		}
	}
	doc.Summary.Projects = len(roots)
	doc.Summary.TotalItems = len(included)
	doc.Summary.Sprints = len(doc.Sprints)
	doc.Summary.Releases = len(doc.Releases)
	logsOut := logs
	if projectID != "" {
		logsOut = logsOut[:0]
		for _, l := range logs {
			if included[l.EntityID] {
				logsOut = append(logsOut, l)
			}
		}
	}
	doc.Logs = logsOut
	doc.Summary.LogEntries = len(logsOut)

	pretty, err := json.MarshalIndent(doc, "", "  ")
	name := "myflow-export"
	if projectID != "" {
		name = "myflow-project-" + projectID
	}
	filename := fmt.Sprintf("%s-%s.json", name, time.Now().Format("2006-01-02"))
	return pretty, filename, err
}

func (s *ExportService) Import(ctx context.Context, raw ImportPayload, user string) (int, error) {
	var items []model.Item
	if len(raw.Projects) > 0 {
		var walk func(n *model.ExportNode, parent string)
		walk = func(n *model.ExportNode, parent string) {
			it := n.Item
			it.ParentID = parent
			if it.RelatedIDs == nil {
				it.RelatedIDs = []string{}
			}
			if it.Tags == nil {
				it.Tags = []string{}
			}
			items = append(items, it)
			for _, ch := range n.Children {
				walk(ch, it.ID)
			}
		}
		for _, p := range raw.Projects {
			walk(p, "")
		}
	} else {
		items = raw.Items
	}
	if len(items) == 0 {
		return 0, fmt.Errorf("no items found in import")
	}
	err := s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.DeleteAllComments(ctx); err != nil {
			return err
		}
		if err := q.ReplaceAllItems(ctx); err != nil {
			return err
		}
		if raw.Sprints != nil {
			if err := q.DeleteAllSprints(ctx); err != nil {
				return err
			}
			for _, sp := range raw.Sprints {
				if err := q.UpsertSprint(ctx, sqlc.UpsertSprintParams{
					ID: sp.ID, Name: sp.Name, Goal: sp.Goal,
					StartDate: sp.StartDate, EndDate: sp.EndDate,
					State: sp.State, ProjectID: sp.ProjectID,
				}); err != nil {
					return err
				}
			}
		}
		if raw.Releases != nil {
			if err := q.DeleteAllReleases(ctx); err != nil {
				return err
			}
			for _, rel := range raw.Releases {
				if err := q.UpsertRelease(ctx, sqlc.UpsertReleaseParams{
					ID: rel.ID, Name: rel.Name, Date: rel.Date,
					ProjectID: rel.ProjectID, Notes: rel.Notes,
				}); err != nil {
					return err
				}
			}
		}
		for _, it := range items {
			if err := s.store.InsertItem(ctx, q, it); err != nil {
				return err
			}
		}
		if raw.Comments != nil {
			if err := q.DeleteAllComments(ctx); err != nil {
				return err
			}
			for _, cm := range raw.Comments {
				if err := q.InsertComment(ctx, sqlc.InsertCommentParams{
					ID: cm.ID, ItemID: cm.ItemID, ParentID: cm.ParentID,
					UserEmail: cm.User, Body: cm.Text,
					CreatedAt: pgtypeNow(), EditedAt: pgtype.Timestamptz{}, Resolved: cm.Resolved,
				}); err != nil {
					return err
				}
			}
		}
		return s.store.AddLog(ctx, q, LogParams(user, "import", "system", "", "", fmt.Sprintf("Imported %d items", len(items))))
	})
	return len(items), err
}
