package service

import (
	"context"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"time"

	"myflow/backend/internal/config"
	"myflow/backend/internal/constants"
	"myflow/backend/internal/model"
	"myflow/backend/internal/realtime"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

type AttachmentService struct {
	store *postgres.Store
	cfg   *config.Config
	hub   *realtime.Hub
}

func NewAttachmentService(store *postgres.Store, cfg *config.Config, hub *realtime.Hub) *AttachmentService {
	return &AttachmentService{store: store, cfg: cfg, hub: hub}
}

func (s *AttachmentService) UploadDir() string {
	if s.cfg.Uploads.Dir != "" {
		return s.cfg.Uploads.Dir
	}
	return "uploads"
}

func (s *AttachmentService) MaxBytes() int64 {
	mb := s.cfg.Uploads.MaxMB
	if mb <= 0 {
		mb = 10
	}
	return int64(mb) * 1024 * 1024
}

func (s *AttachmentService) List(ctx context.Context, itemID string) ([]model.Attachment, error) {
	rows, err := s.store.Q.ListAttachmentsByItem(ctx, itemID)
	if err != nil {
		return nil, err
	}
	out := make([]model.Attachment, len(rows))
	for i, r := range rows {
		out[i] = attachmentFromRow(r)
	}
	return out, nil
}

func (s *AttachmentService) Upload(ctx context.Context, itemID, filename, contentType string, size int64, r io.Reader, user string) (model.Attachment, error) {
	if _, err := s.store.GetItem(ctx, itemID); err != nil {
		return model.Attachment{}, fmt.Errorf("item not found")
	}
	if size > s.MaxBytes() {
		return model.Attachment{}, fmt.Errorf("file too large (max %d MB)", s.cfg.Uploads.MaxMB)
	}
	if err := validateUpload(filename, contentType); err != nil {
		return model.Attachment{}, err
	}
	id := NewID()
	safeName := filepath.Base(strings.ReplaceAll(filename, "..", ""))
	dir := s.UploadDir()
	if err := os.MkdirAll(dir, 0o755); err != nil {
		return model.Attachment{}, err
	}
	path := filepath.Join(dir, id+"_"+safeName)
	f, err := os.Create(path)
	if err != nil {
		return model.Attachment{}, err
	}
	n, err := io.Copy(f, io.LimitReader(r, s.MaxBytes()+1))
	_ = f.Close()
	if err != nil || n > s.MaxBytes() {
		_ = os.Remove(path)
		return model.Attachment{}, fmt.Errorf("upload failed")
	}
	now := time.Now().UTC()
	if contentType == "" {
		contentType = "application/octet-stream"
	}
	err = s.store.Q.InsertAttachment(ctx, sqlc.InsertAttachmentParams{
		ID: id, ItemID: itemID, Filename: safeName, ContentType: contentType,
		SizeBytes: n, StoragePath: path, UploadedBy: user,
		CreatedAt: pgtype.Timestamptz{Time: now, Valid: true},
	})
	if err != nil {
		_ = os.Remove(path)
		return model.Attachment{}, err
	}
	att := model.Attachment{
		ID: id, ItemID: itemID, Filename: safeName, ContentType: contentType,
		SizeBytes: n, UploadedBy: user, CreatedAt: now.Format(time.RFC3339Nano),
	}
	if s.hub != nil {
		s.hub.Broadcast(realtime.Event{Type: realtime.EventWorkspace, Payload: map[string]string{"action": "attachment"}})
	}
	return att, nil
}

func (s *AttachmentService) Open(ctx context.Context, id string) (model.Attachment, string, error) {
	row, err := s.store.Q.GetAttachment(ctx, id)
	if err != nil {
		return model.Attachment{}, "", err
	}
	return attachmentFromRow(row), row.StoragePath, nil
}

func (s *AttachmentService) Delete(ctx context.Context, id, user string) error {
	row, err := s.store.Q.GetAttachment(ctx, id)
	if err != nil {
		return err
	}
	if err := s.store.Q.DeleteAttachment(ctx, id); err != nil {
		return err
	}
	_ = os.Remove(row.StoragePath)
	_ = s.store.AddLog(ctx, nil, logParams(user, "delete", "attachment", id, row.Filename, "Removed file"))
	if s.hub != nil {
		s.hub.Broadcast(realtime.Event{Type: realtime.EventWorkspace, Payload: map[string]string{"action": "attachment"}})
	}
	return nil
}

// validateUpload enforces the extension allowlist and, when a content type is
// supplied, a secondary MIME prefix check. Files without an extension or with a
// disallowed one are rejected before anything is written to disk.
func validateUpload(filename, contentType string) error {
	ext := strings.ToLower(filepath.Ext(filename))
	if ext == "" {
		return fmt.Errorf("file type not allowed: missing extension")
	}
	if !constants.AllowedUploadExtensions[ext] {
		return fmt.Errorf("file type not allowed: %s", ext)
	}
	ct := strings.ToLower(strings.TrimSpace(contentType))
	if ct == "" {
		return nil
	}
	if i := strings.IndexByte(ct, ';'); i >= 0 {
		ct = strings.TrimSpace(ct[:i])
	}
	for _, p := range constants.AllowedUploadContentTypePrefixes {
		if strings.HasPrefix(ct, p) {
			return nil
		}
	}
	return fmt.Errorf("content type not allowed: %s", contentType)
}

func attachmentFromRow(r sqlc.ItemAttachment) model.Attachment {
	att := model.Attachment{
		ID: r.ID, ItemID: r.ItemID, Filename: r.Filename, ContentType: r.ContentType,
		SizeBytes: r.SizeBytes, UploadedBy: r.UploadedBy,
	}
	if r.CreatedAt.Valid {
		att.CreatedAt = r.CreatedAt.Time.UTC().Format(time.RFC3339Nano)
	}
	return att
}
