package controller

import (
	"net/http"
	"strconv"

	apperr "myflow/backend/internal/errors"
	"myflow/backend/internal/middleware"
	"myflow/backend/internal/pkg/httpx"
	"myflow/backend/internal/service"
)

type ChatController struct {
	Chat *service.ChatService
	WS   *service.WorkspaceService
}

func (c *ChatController) ListMessages(w http.ResponseWriter, r *http.Request) {
	q := r.URL.Query()
	channel := q.Get("channel")
	if channel == "" {
		channel = service.ChatGlobalType
	}
	after := q.Get("after")
	limit, _ := strconv.Atoi(q.Get("limit"))
	msgs, err := c.Chat.List(r.Context(), channel, q.Get("peer"), after, limit, middleware.User(r))
	httpx.Write(w, http.StatusOK, msgs, err)
}

func (c *ChatController) SendMessage(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Channel string `json:"channel"`
		Peer    string `json:"peer"`
		Body    string `json:"body"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	if in.Channel == "" {
		in.Channel = service.ChatGlobalType
	}
	msg, err := c.Chat.Send(r.Context(), in.Channel, in.Peer, in.Body, middleware.User(r))
	httpx.Write(w, http.StatusOK, msg, err)
}

func (c *ChatController) MarkRead(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Channel string `json:"channel"`
		Peer    string `json:"peer"`
	}
	if err := httpx.Decode(r, &in); err != nil {
		httpx.Err(w, err)
		return
	}
	if in.Channel == "" {
		in.Channel = service.ChatGlobalType
	}
	err := c.Chat.MarkRead(r.Context(), in.Channel, in.Peer, middleware.User(r))
	httpx.Write(w, http.StatusOK, map[string]any{"ok": true}, err)
}

func (c *ChatController) Unread(w http.ResponseWriter, r *http.Request) {
	sum, err := c.Chat.Unread(r.Context(), middleware.User(r))
	httpx.Write(w, http.StatusOK, sum, err)
}

func (c *ChatController) Threads(w http.ResponseWriter, r *http.Request) {
	users, err := c.WS.ListUsers(r.Context())
	if err != nil {
		httpx.Err(w, apperr.ErrInternal)
		return
	}
	threads, err := c.Chat.Threads(r.Context(), middleware.User(r), users)
	httpx.Write(w, http.StatusOK, threads, err)
}
