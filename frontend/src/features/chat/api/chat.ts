import { http } from "@/shared/lib/http/client";
import type { ChatMessage, ChatThread, ChatUnread, ChatChannel } from "@/entities/chat/model/types";

export async function fetchChatMessages(
  channel: ChatChannel,
  peer?: string,
  after?: string
): Promise<ChatMessage[]> {
  const { data } = await http.get<ChatMessage[]>("/chat/messages", {
    params: { channel, peer, after, limit: 150 },
  });
  return data;
}

export async function sendChatMessage(
  channel: ChatChannel,
  body: string,
  peer?: string
): Promise<ChatMessage> {
  const { data } = await http.post<ChatMessage>("/chat/messages", { channel, peer, body });
  return data;
}

export async function markChatRead(channel: ChatChannel, peer?: string): Promise<void> {
  await http.post("/chat/read", { channel, peer });
}

export async function fetchChatUnread(): Promise<ChatUnread> {
  const { data } = await http.get<ChatUnread>("/chat/unread");
  return data;
}

export async function fetchChatThreads(): Promise<ChatThread[]> {
  const { data } = await http.get<ChatThread[]>("/chat/threads");
  return data;
}
