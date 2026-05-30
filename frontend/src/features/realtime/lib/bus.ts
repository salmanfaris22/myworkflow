import type { ChatMessage } from "@/entities/chat/model/types";

export type ToastPayload = {
  kind?: string;
  title?: string;
  body?: string;
  channel?: string;
};

export type OpenChatRequest = { tab?: "global" | "dm" };

type Handlers = {
  chat?: (msg: ChatMessage) => void;
  workspace?: (action?: string) => void;
  toast?: (payload: ToastPayload) => void;
  mentionCount?: (delta: number) => void;
  openChat?: (req: OpenChatRequest) => void;
};

class RealtimeBus {
  private listeners = new Set<Partial<Handlers>>();

  subscribe(h: Partial<Handlers>) {
    this.listeners.add(h);
    return () => {
      this.listeners.delete(h);
    };
  }

  emitChat(msg: ChatMessage) {
    this.listeners.forEach((l) => l.chat?.(msg));
  }

  emitWorkspace(action?: string) {
    this.listeners.forEach((l) => l.workspace?.(action));
  }

  emitToast(payload: ToastPayload) {
    this.listeners.forEach((l) => l.toast?.(payload));
  }

  emitMentionCount(delta: number) {
    this.listeners.forEach((l) => l.mentionCount?.(delta));
  }

  requestOpenChat(req: OpenChatRequest = {}) {
    this.listeners.forEach((l) => l.openChat?.(req));
  }
}

export const realtimeBus = new RealtimeBus();
