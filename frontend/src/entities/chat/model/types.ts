export type ChatMessage = {
  id: string;
  channelType: string;
  peer?: string;
  sender: string;
  senderName?: string;
  body: string;
  timestamp: string;
  mine: boolean;
};

export type ChatThread = {
  peer: string;
  peerName: string;
  lastBody: string;
  lastAt: string;
  unread: number;
};

export type ChatUnread = {
  global: number;
  direct: number;
  mentions: number;
  total: number;
  byPeer: Record<string, number>;
};

export type ChatChannel = "global" | "dm";
