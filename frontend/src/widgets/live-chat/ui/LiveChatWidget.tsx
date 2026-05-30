import { useEffect, useRef, useState } from "react";
import type { User } from "@/entities/user";
import { realtimeBus, useRealtimeStatusOptional } from "@/features/realtime";
import { ChatComposer, ChatSendButton } from "@/features/chat/ui/ChatComposer";
import { ChatMessageBody } from "@/features/chat/ui/ChatMessageBody";
import { useLiveChat } from "@/features/chat/model/useLiveChat";
import { ConnectionDot } from "@/shared/ui/ConnectionDot/ConnectionDot";
import { Icon } from "@/shared/ui";
import { fmtTimeMs } from "@/shared/lib/format";

type Props = {
  userEmail: string;
  users: User[];
};

function shortTime(ts: string) {
  if (!ts) return "";
  const p = fmtTimeMs(ts).split(" ");
  return p.length > 1 ? p.slice(1).join(" ") : fmtTimeMs(ts);
}

function Badge({ n }: { n: number }) {
  if (!n) return null;
  return (
    <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e5484d] text-white text-[10px] font-bold flex items-center justify-center shadow-sm">
      {n > 99 ? "99+" : n}
    </span>
  );
}

export function LiveChatWidget({ userEmail, users }: Props) {
  const rt = useRealtimeStatusOptional();
  const wsConnected = rt?.connected ?? false;
  const wsStatus = rt?.status ?? "offline";
  const chat = useLiveChat(userEmail, users, true, wsConnected);
  const [draft, setDraft] = useState("");
  const listRef = useRef<HTMLDivElement>(null);
  const prevLen = useRef(0);

  useEffect(() => {
    return realtimeBus.subscribe({
      openChat: () => chat.openPanel(),
    });
  }, [chat.openPanel]);

  useEffect(() => {
    if (!chat.open || !listRef.current) return;
    const el = listRef.current;
    const grew = chat.messages.length > prevLen.current;
    prevLen.current = chat.messages.length;
    if (grew || prevLen.current <= 1) {
      el.scrollTo({ top: el.scrollHeight, behavior: grew ? "smooth" : "auto" });
    }
  }, [chat.open, chat.messages.length, chat.tab, chat.peer]);

  const onSend = async () => {
    const t = draft;
    setDraft("");
    await chat.send(t);
  };

  const title =
    chat.tab === "global"
      ? "Global chat"
      : chat.peer
        ? chat.threads.find((t) => t.peer === chat.peer)?.peerName || chat.peer.split("@")[0]
        : "Direct messages";

  const inputDisabled = (chat.tab === "dm" && !chat.peer) || chat.sending;
  const inputPlaceholder =
    chat.tab === "dm" && !chat.peer ? "Select a person first…" : "Message the team…";

  return (
    <div className="fixed z-[60] bottom-4 right-4 flex flex-col items-end gap-3 pointer-events-none">
      {chat.open && (
        <div
          className="pointer-events-auto w-[min(100vw-2rem,400px)] h-[min(72vh,560px)] surface border bd2 rounded-2xl shadow-lg flex flex-col overflow-hidden anim-fade"
          style={{ boxShadow: "var(--shadow-lg)" }}
        >
          <div
            className="flex items-center gap-2 px-4 py-3 border-b bd flex-shrink-0"
            style={{ background: "linear-gradient(135deg, var(--accent-soft), var(--panel))" }}
          >
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center text-white flex-shrink-0"
              style={{ background: "var(--accent)" }}
            >
              <Icon name="FiMessageCircle" size={18} />
            </div>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm txt truncate flex items-center gap-2">
                Live chat
                <ConnectionDot status={wsStatus} size={7} showLabel />
              </div>
              <div className="text-[11px] muted truncate">{title}</div>
            </div>
            <button type="button" className="btn !p-2 !border-0" onClick={chat.closePanel} title="Minimize">
              <Icon name="FiMinus" size={16} />
            </button>
          </div>

          <div className="flex border-b bd flex-shrink-0">
            <button
              type="button"
              className={`flex-1 py-2.5 text-[13px] font-semibold relative ${chat.tab === "global" ? "txt border-b-2" : "muted"}`}
              style={chat.tab === "global" ? { borderColor: "var(--accent)" } : undefined}
              onClick={() => chat.setTab("global")}
            >
              Global
              {chat.unread.global > 0 && (
                <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-[#e5484d] text-white">
                  {chat.unread.global}
                </span>
              )}
            </button>
            <button
              type="button"
              className={`flex-1 py-2.5 text-[13px] font-semibold ${chat.tab === "dm" ? "txt border-b-2" : "muted"}`}
              style={chat.tab === "dm" ? { borderColor: "var(--accent)" } : undefined}
              onClick={() => chat.setTab("dm")}
            >
              Personal
              {chat.unread.direct > 0 && (
                <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-[#e5484d] text-white">
                  {chat.unread.direct}
                </span>
              )}
            </button>
          </div>

          {chat.unread.mentions > 0 && (
            <div className="px-3 py-1.5 text-[11px] border-b bd flex items-center gap-1.5 surface2">
              <Icon name="FiAtSign" size={12} style={{ color: "var(--accent)" }} />
              <span className="txt font-medium">
                {chat.unread.mentions} unread mention{chat.unread.mentions === 1 ? "" : "s"}
              </span>
            </div>
          )}

          {chat.tab === "dm" && (
            <div className="border-b bd max-h-[120px] overflow-y-auto flex-shrink-0">
              {chat.threads.length ? (
                chat.threads.map((t) => (
                  <button
                    key={t.peer}
                    type="button"
                    onClick={() => chat.selectPeer(t.peer)}
                    className={`w-full text-left px-3 py-2 flex items-center gap-2 border-b bd last:border-0 hover:surface2 transition-colors ${chat.peer === t.peer ? "surface2" : ""}`}
                  >
                    <div
                      className="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                      style={{ background: "var(--accent)" }}
                    >
                      {(t.peerName || t.peer)[0]?.toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[13px] font-semibold txt truncate">{t.peerName || t.peer}</div>
                      <div className="text-[11px] muted truncate">{t.lastBody || "Start a conversation"}</div>
                    </div>
                    {t.unread > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-[#e5484d] text-white font-bold">
                        {t.unread}
                      </span>
                    )}
                  </button>
                ))
              ) : (
                <div className="p-3 text-[12px] muted">No team members yet — invite someone in Settings.</div>
              )}
            </div>
          )}

          <div ref={listRef} className="flex-1 overflow-y-auto p-3 space-y-2 bg-app">
            {chat.tab === "dm" && !chat.peer ? (
              <div className="h-full flex flex-col items-center justify-center text-center muted text-sm px-4">
                <Icon name="FiUsers" size={28} className="mb-2 opacity-50" />
                Pick someone above to start a personal chat
              </div>
            ) : chat.messages.length ? (
              chat.messages.map((m) => (
                <div key={m.id} className={`flex ${m.mine ? "justify-end" : "justify-start"} anim-fade`}>
                  <div
                    className={`max-w-[85%] rounded-2xl px-3 py-2 text-[13px] ${m.mine ? "text-white rounded-br-md" : "surface border bd rounded-bl-md txt"}`}
                    style={m.mine ? { background: "var(--accent)" } : undefined}
                  >
                    {!m.mine && chat.tab === "global" && (
                      <div className="text-[10px] font-bold opacity-80 mb-0.5">
                        {m.senderName || m.sender.split("@")[0]}
                      </div>
                    )}
                    <ChatMessageBody body={m.body} mine={m.mine} />
                    <div className={`text-[10px] mt-1 ${m.mine ? "text-white/70" : "muted"}`}>
                      {shortTime(m.timestamp)}
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center muted text-sm px-4">
                <Icon name="FiMessageSquare" size={28} className="mb-2 opacity-50" />
                {chat.tab === "global" ? "Say hi to the team in global chat" : "No messages yet — say hello!"}
              </div>
            )}
          </div>

          <div className="p-3 border-t bd flex gap-2 flex-shrink-0 surface items-start">
            <ChatComposer
              value={draft}
              onChange={setDraft}
              onSend={onSend}
              users={users}
              currentUser={userEmail}
              disabled={inputDisabled}
              sending={chat.sending}
              placeholder={inputPlaceholder}
            />
            <ChatSendButton disabled={!draft.trim() || inputDisabled} sending={chat.sending} onClick={onSend} />
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => (chat.open ? chat.closePanel() : chat.openPanel())}
        className="pointer-events-auto relative w-14 h-14 rounded-full text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 active:scale-95"
        style={{ background: "var(--accent)", boxShadow: "var(--shadow-lg)" }}
        title={chat.open ? "Close chat" : "Open live chat"}
      >
        <Icon name={chat.open ? "FiX" : "FiMessageCircle"} size={22} />
        {!chat.open && <Badge n={chat.unread.total} />}
        <span className="absolute bottom-1 right-1 ring-2 ring-white rounded-full">
          <ConnectionDot status={wsStatus} size={10} />
        </span>
      </button>
    </div>
  );
}
