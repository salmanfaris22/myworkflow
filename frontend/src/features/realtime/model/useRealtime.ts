import { useCallback, useEffect, useRef, useState } from "react";
import type { ChatMessage } from "@/entities/chat/model/types";
import { realtimeBus, type ToastPayload } from "../lib/bus";
import { wsUrl } from "../lib/wsUrl";

export type RealtimeConnectionStatus = "connected" | "connecting" | "reconnecting" | "offline";

type WsEvent = {
  type: string;
  payload?: unknown;
};

function closeReason(code: number, reason: string) {
  if (reason) return reason;
  switch (code) {
    case 1000:
      return "Connection closed normally";
    case 1001:
      return "Server going away";
    case 1006:
      return "Connection lost — check API is running and reachable";
    case 1008:
      return "Policy violation";
    case 1011:
      return "Server error";
    default:
      return code ? `Closed (code ${code})` : "Connection closed";
  }
}

export function useRealtime(enabled: boolean) {
  const [status, setStatus] = useState<RealtimeConnectionStatus>("connecting");
  const [lastError, setLastError] = useState<string | null>(null);
  const [reconnectAttempt, setReconnectAttempt] = useState(0);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const everConnected = useRef(false);
  const retryRef = useRef(0);

  const reconnect = useCallback(() => {
    retryRef.current = 0;
    setLastError(null);
    setReconnectNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    if (!enabled) {
      setStatus("offline");
      return;
    }

    let ws: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let closed = false;

    const connect = () => {
      const url = wsUrl();
      if (!url) {
        setStatus("offline");
        setLastError("Not signed in");
        return;
      }
      if (closed) return;

      setStatus(everConnected.current ? "reconnecting" : "connecting");
      ws = new WebSocket(url);

      ws.onopen = () => {
        retryRef.current = 0;
        everConnected.current = true;
        setReconnectAttempt(0);
        setLastError(null);
        setStatus("connected");
      };

      ws.onclose = (ev) => {
        ws = null;
        if (closed) return;
        if (ev.code !== 1000) {
          setLastError(closeReason(ev.code, ev.reason));
        }
        setStatus("reconnecting");
        const attempt = retryRef.current + 1;
        retryRef.current = attempt;
        setReconnectAttempt(attempt);
        const delay = Math.min(30000, 1000 * 2 ** Math.min(attempt - 1, 5));
        timer = setTimeout(connect, delay);
      };

      ws.onerror = () => {
        setLastError("WebSocket error — is the API running?");
      };

      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as WsEvent;
          switch (msg.type) {
            case "chat":
              realtimeBus.emitChat(msg.payload as ChatMessage);
              break;
            case "workspace": {
              const p = msg.payload as { action?: string } | undefined;
              realtimeBus.emitWorkspace(p?.action);
              break;
            }
            case "toast":
              realtimeBus.emitToast((msg.payload as ToastPayload) || {});
              break;
            case "mention_count": {
              const p = msg.payload as { delta?: number } | undefined;
              realtimeBus.emitMentionCount(p?.delta ?? 1);
              break;
            }
            default:
              break;
          }
        } catch {
          /* ignore malformed frames */
        }
      };
    };

    connect();

    return () => {
      closed = true;
      if (timer) clearTimeout(timer);
      ws?.close(1000);
      setStatus("offline");
    };
  }, [enabled, reconnectNonce]);

  return {
    connected: status === "connected",
    status,
    lastError,
    reconnectAttempt,
    reconnect,
  };
}
