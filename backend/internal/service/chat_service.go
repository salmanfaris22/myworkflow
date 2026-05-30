package service

import (
	"context"
	"fmt"
	"sort"
	"strings"
	"time"

	"myflow/backend/internal/lib/mentions"
	"myflow/backend/internal/model"
	"myflow/backend/internal/realtime"
	"myflow/backend/internal/repository/postgres"
	"myflow/backend/internal/repository/postgres/sqlc"

	"github.com/jackc/pgx/v5/pgtype"
)

const (
	ChatGlobalType = "global"
	ChatGlobalKey  = "global"
	ChatDMType     = "dm"
)

type ChatService struct {
	store *postgres.Store
	hub   *realtime.Hub
}

func NewChatService(store *postgres.Store, hub *realtime.Hub) *ChatService {
	return &ChatService{store: store, hub: hub}
}

func DMChannelKey(a, b string) string {
	pair := []string{a, b}
	sort.Strings(pair)
	return "dm:" + pair[0] + "|" + pair[1]
}

func peerFromDMKey(key, user string) string {
	key = strings.TrimPrefix(key, "dm:")
	parts := strings.Split(key, "|")
	if len(parts) != 2 {
		return ""
	}
	if parts[0] == user {
		return parts[1]
	}
	if parts[1] == user {
		return parts[0]
	}
	return ""
}

func (s *ChatService) channelKey(channelType, peer, user string) (string, error) {
	switch channelType {
	case ChatGlobalType:
		return ChatGlobalKey, nil
	case ChatDMType:
		if peer == "" || peer == user {
			return "", fmt.Errorf("peer required")
		}
		return DMChannelKey(user, peer), nil
	default:
		return "", fmt.Errorf("invalid channel")
	}
}

func (s *ChatService) Send(ctx context.Context, channelType, peer, body, user string) (model.ChatMessage, error) {
	body = strings.TrimSpace(body)
	if body == "" {
		return model.ChatMessage{}, fmt.Errorf("message required")
	}
	if len(body) > 4000 {
		return model.ChatMessage{}, fmt.Errorf("message too long")
	}
	key, err := s.channelKey(channelType, peer, user)
	if err != nil {
		return model.ChatMessage{}, err
	}
	now := time.Now().UTC()
	msg := model.ChatMessage{
		ID: NewID(), ChannelType: channelType, Peer: peer,
		Sender: user, Body: body,
		Timestamp: now.Format(time.RFC3339Nano), Mine: true,
	}
	mentioned := mentions.ExtractEmails(body)

	err = s.store.WithTx(ctx, func(q *sqlc.Queries) error {
		if err := q.InsertChatMessage(ctx, sqlc.InsertChatMessageParams{
			ID: msg.ID, ChannelType: channelType, ChannelKey: key,
			SenderEmail: user, Body: body,
			CreatedAt: pgtype.Timestamptz{Time: now, Valid: true},
		}); err != nil {
			return err
		}
		for _, em := range mentioned {
			if em == user {
				continue
			}
			if _, err := s.store.GetUserByEmail(ctx, em); err != nil {
				continue
			}
			_ = q.InsertChatMention(ctx, sqlc.InsertChatMentionParams{
				ID: NewID(), MessageID: msg.ID, MentionedEmail: em,
				CreatedAt: pgtype.Timestamptz{Time: now, Valid: true},
			})
		}
		return s.store.AddLog(ctx, q, logParams(user, "chat", channelType, key, "", "Sent chat message"))
	})
	if err != nil {
		return model.ChatMessage{}, err
	}
	msg.SenderName = s.userName(ctx, user)

	if s.hub != nil {
		s.hub.Broadcast(realtime.Event{Type: realtime.EventChat, Payload: msg})
		senderName := msg.SenderName
		for _, em := range mentioned {
			if em == user {
				continue
			}
			s.hub.SendTo(em, realtime.Event{
				Type: realtime.EventToast,
				Payload: map[string]any{
					"kind":    "mention",
					"title":   senderName + " mentioned you",
					"body":    body,
					"channel": channelType,
				},
			})
			s.hub.SendTo(em, realtime.Event{Type: realtime.EventMention, Payload: map[string]any{"delta": 1}})
		}
	}
	return msg, nil
}

func (s *ChatService) List(ctx context.Context, channelType, peer, after string, limit int, user string) ([]model.ChatMessage, error) {
	if limit <= 0 {
		limit = 100
	}
	if limit > 300 {
		limit = 300
	}
	key, err := s.channelKey(channelType, peer, user)
	if err != nil {
		return nil, err
	}
	var rows []sqlc.ChatMessage
	if after != "" {
		t, err := time.Parse(time.RFC3339Nano, after)
		if err != nil {
			t, err = time.Parse(time.RFC3339, after)
			if err != nil {
				return nil, fmt.Errorf("invalid after timestamp")
			}
		}
		rows, err = s.store.Q.ListChatMessagesAfter(ctx, sqlc.ListChatMessagesAfterParams{
			ChannelType: channelType, ChannelKey: key,
			CreatedAt: pgtype.Timestamptz{Time: t, Valid: true},
			Limit:     int32(limit),
		})
		if err != nil {
			return nil, err
		}
	} else {
		rows, err = s.store.Q.ListChatMessages(ctx, sqlc.ListChatMessagesParams{
			ChannelType: channelType, ChannelKey: key, Limit: int32(limit),
		})
		if err != nil {
			return nil, err
		}
	}
	return s.mapMessages(ctx, rows, channelType, user), nil
}

func (s *ChatService) MarkRead(ctx context.Context, channelType, peer, user string) error {
	key, err := s.channelKey(channelType, peer, user)
	if err != nil {
		return err
	}
	now := time.Now().UTC()
	if err := s.store.Q.UpsertChatReadState(ctx, sqlc.UpsertChatReadStateParams{
		UserEmail: user, ChannelType: channelType, ChannelKey: key,
		LastReadAt: pgtype.Timestamptz{Time: now, Valid: true},
	}); err != nil {
		return err
	}
	return s.store.Q.MarkMentionsReadForUser(ctx, sqlc.MarkMentionsReadForUserParams{
		MentionedEmail: user,
		ReadAt:         pgtype.Timestamptz{Time: now, Valid: true},
	})
}

func (s *ChatService) Unread(ctx context.Context, user string) (model.ChatUnreadSummary, error) {
	out := model.ChatUnreadSummary{ByPeer: map[string]int{}}
	g, err := s.store.Q.CountUnreadInChannel(ctx, sqlc.CountUnreadInChannelParams{
		UserEmail: user, ChannelType: ChatGlobalType, ChannelKey: ChatGlobalKey,
	})
	if err != nil {
		return out, err
	}
	out.Global = int(g)

	keys, err := s.store.Q.ListDMChannelKeysForUser(ctx, user)
	if err != nil {
		return out, err
	}
	for _, key := range keys {
		peer := peerFromDMKey(key, user)
		if peer == "" {
			continue
		}
		n, err := s.store.Q.CountUnreadInChannel(ctx, sqlc.CountUnreadInChannelParams{
			UserEmail: user, ChannelType: ChatDMType, ChannelKey: key,
		})
		if err != nil {
			continue
		}
		if n > 0 {
			out.ByPeer[peer] = int(n)
			out.Direct += int(n)
		}
	}
	mn, _ := s.store.Q.CountUnreadMentions(ctx, user)
	out.Mentions = int(mn)
	out.Total = out.Global + out.Direct + out.Mentions
	return out, nil
}

func (s *ChatService) Threads(ctx context.Context, user string, allUsers []model.User) ([]model.ChatThread, error) {
	unread, err := s.Unread(ctx, user)
	if err != nil {
		return nil, err
	}
	seen := map[string]bool{}
	var threads []model.ChatThread

	addThread := func(peer string) {
		if peer == "" || peer == user || seen[peer] {
			return
		}
		seen[peer] = true
		key := DMChannelKey(user, peer)
		last, err := s.store.Q.GetLatestChatMessageInChannel(ctx, sqlc.GetLatestChatMessageInChannelParams{
			ChannelType: ChatDMType, ChannelKey: key,
		})
		th := model.ChatThread{
			Peer: peer, PeerName: s.userNameByEmail(allUsers, peer),
			Unread: unread.ByPeer[peer],
		}
		if err == nil {
			th.LastBody = last.Body
			if last.CreatedAt.Valid {
				th.LastAt = last.CreatedAt.Time.UTC().Format(time.RFC3339Nano)
			}
		}
		threads = append(threads, th)
	}

	for peer := range unread.ByPeer {
		addThread(peer)
	}
	keys, _ := s.store.Q.ListDMChannelKeysForUser(ctx, user)
	for _, key := range keys {
		addThread(peerFromDMKey(key, user))
	}
	for _, u := range allUsers {
		if u.Email != user {
			addThread(u.Email)
		}
	}

	sort.Slice(threads, func(i, j int) bool {
		if threads[i].LastAt == "" {
			return false
		}
		if threads[j].LastAt == "" {
			return true
		}
		return threads[i].LastAt > threads[j].LastAt
	})
	return threads, nil
}

func (s *ChatService) mapMessages(ctx context.Context, rows []sqlc.ChatMessage, channelType, user string) []model.ChatMessage {
	out := make([]model.ChatMessage, len(rows))
	for i, r := range rows {
		ts := ""
		if r.CreatedAt.Valid {
			ts = r.CreatedAt.Time.UTC().Format(time.RFC3339Nano)
		}
		peer := ""
		if channelType == ChatDMType {
			peer = peerFromDMKey(r.ChannelKey, user)
		}
		out[i] = model.ChatMessage{
			ID: r.ID, ChannelType: r.ChannelType, Peer: peer,
			Sender: r.SenderEmail, SenderName: s.userName(ctx, r.SenderEmail),
			Body: r.Body, Timestamp: ts, Mine: r.SenderEmail == user,
		}
	}
	return out
}

func (s *ChatService) userName(ctx context.Context, email string) string {
	u, err := s.store.GetUserByEmail(ctx, email)
	if err != nil || u.Name == "" {
		return strings.Split(email, "@")[0]
	}
	return u.Name
}

func (s *ChatService) userNameByEmail(users []model.User, email string) string {
	for _, u := range users {
		if u.Email == email {
			if u.Name != "" {
				return u.Name
			}
			break
		}
	}
	return strings.Split(email, "@")[0]
}
