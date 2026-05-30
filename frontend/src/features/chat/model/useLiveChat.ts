import { useCallback, useEffect, useRef, useState } from "react";
import type { User } from "@/entities/user";
import type { ChatChannel, ChatMessage, ChatThread, ChatUnread } from "@/entities/chat/model/types";
import {
  fetchChatMessages,
  fetchChatThreads,
  fetchChatUnread,
  markChatRead,
  sendChatMessage,
} from "@/features/chat/api/chat";
import { realtimeBus } from "@/features/realtime";

type Tab = "global" | "dm";

function matchesChannel(msg: ChatMessage, tab: Tab, peer: string, userEmail: string) {
  if (msg.channelType === "global" && tab === "global") return true;
  if (msg.channelType !== "dm" || tab !== "dm" || !peer) return false;
  return msg.sender === peer || msg.peer === peer || msg.sender === userEmail;
}

export function useLiveChat(userEmail: string, users: User[], enabled: boolean, wsConnected = false) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("global");
  const [peer, setPeer] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [threads, setThreads] = useState<ChatThread[]>([]);
  const [unread, setUnread] = useState<ChatUnread>({
    global: 0,
    direct: 0,
    mentions: 0,
    total: 0,
    byPeer: {},
  });
  const [sending, setSending] = useState(false);
  const lastTs = useRef<string>("");
  const tabRef = useRef(tab);
  const peerRef = useRef(peer);
  const openRef = useRef(open);

  tabRef.current = tab;
  peerRef.current = peer;
  openRef.current = open;

  const refreshUnread = useCallback(async () => {
    try {
      setUnread(await fetchChatUnread());
    } catch {
      /* ignore */
    }
  }, []);

  const refreshThreads = useCallback(async () => {
    try {
      setThreads(await fetchChatThreads());
    } catch {
      /* ignore */
    }
  }, []);

  const loadMessages = useCallback(
    async (incremental = false) => {
      const channel: ChatChannel = tab === "global" ? "global" : "dm";
      if (channel === "dm" && !peer) {
        setMessages([]);
        return;
      }
      try {
        const after = incremental ? lastTs.current : "";
        const list = await fetchChatMessages(
          channel,
          channel === "dm" ? peer : undefined,
          after || undefined
        );
        if (incremental && list.length) {
          setMessages((prev) => {
            const ids = new Set(prev.map((m) => m.id));
            const add = list.filter((m) => !ids.has(m.id));
            return add.length ? [...prev, ...add] : prev;
          });
        } else if (!incremental) {
          setMessages(list);
        }
        if (list.length) {
          lastTs.current = list[list.length - 1].timestamp;
        }
        if (open) {
          await markChatRead(channel, channel === "dm" ? peer : undefined);
          await refreshUnread();
        }
      } catch {
        /* ignore */
      }
    },
    [tab, peer, open, refreshUnread]
  );

  const selectPeer = useCallback((email: string) => {
    setPeer(email);
    setTab("dm");
    lastTs.current = "";
  }, []);

  const send = useCallback(
    async (body: string) => {
      const text = body.trim();
      if (!text || sending) return;
      setSending(true);
      try {
        const channel: ChatChannel = tab === "global" ? "global" : "dm";
        if (channel === "dm" && !peer) return;
        const msg = await sendChatMessage(channel, text, channel === "dm" ? peer : undefined);
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        lastTs.current = msg.timestamp;
        await refreshUnread();
        await refreshThreads();
      } finally {
        setSending(false);
      }
    },
    [tab, peer, sending, refreshUnread, refreshThreads]
  );

  useEffect(() => {
    if (!enabled) return;
    refreshUnread();
    const ms = wsConnected ? (open ? 30000 : 60000) : open ? 5000 : 12000;
    const id = setInterval(refreshUnread, ms);
    return () => clearInterval(id);
  }, [enabled, open, refreshUnread, wsConnected]);

  useEffect(() => {
    if (!enabled || !open) return;
    refreshThreads();
  }, [enabled, open, refreshThreads]);

  useEffect(() => {
    if (!enabled || !open) return;
    lastTs.current = "";
    loadMessages(false);
    if (wsConnected) return;
    const id = setInterval(() => loadMessages(true), 3000);
    return () => clearInterval(id);
  }, [enabled, open, tab, peer, loadMessages, wsConnected]);

  useEffect(() => {
    if (!enabled || !open) return;
    const channel: ChatChannel = tab === "global" ? "global" : "dm";
    if (channel === "dm" && !peer) return;
    markChatRead(channel, channel === "dm" ? peer : undefined).then(refreshUnread);
  }, [enabled, open, tab, peer, messages.length, refreshUnread]);

  useEffect(() => {
    if (!enabled) return;
    return realtimeBus.subscribe({
      chat: (msg) => {
        if (!matchesChannel(msg, tabRef.current, peerRef.current, userEmail)) return;
        setMessages((prev) => {
          if (prev.some((m) => m.id === msg.id)) return prev;
          return [...prev, { ...msg, mine: msg.sender === userEmail }];
        });
        if (msg.timestamp) lastTs.current = msg.timestamp;
        if (openRef.current) {
          const channel: ChatChannel = tabRef.current === "global" ? "global" : "dm";
          markChatRead(channel, channel === "dm" ? peerRef.current : undefined).then(refreshUnread);
        } else {
          refreshUnread();
        }
        refreshThreads();
      },
      mentionCount: () => refreshUnread(),
    });
  }, [enabled, userEmail, refreshUnread, refreshThreads]);

  const openPanel = useCallback(() => setOpen(true), []);
  const closePanel = useCallback(() => setOpen(false), []);

  return {
    open,
    openPanel,
    closePanel,
    tab,
    setTab,
    peer,
    selectPeer,
    messages,
    threads,
    unread,
    team: users.filter((u) => u.email !== userEmail),
    send,
    sending,
  };
}
