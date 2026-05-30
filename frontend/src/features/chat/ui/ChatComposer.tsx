import { useCallback, useMemo, useRef, useState, type KeyboardEvent } from "react";
import type { User } from "@/entities/user";
import { Icon } from "@/shared/ui";
import {
  activeMention,
  filterMentionUsers,
  insertMention,
  type MentionMatch,
} from "../lib/mentions";

type Props = {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  users: User[];
  currentUser: string;
  disabled?: boolean;
  sending?: boolean;
  placeholder?: string;
};

export function ChatComposer({
  value,
  onChange,
  onSend,
  users,
  currentUser,
  disabled,
  sending,
  placeholder,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [mentionIdx, setMentionIdx] = useState(0);
  const [mentionMatch, setMentionMatch] = useState<MentionMatch | null>(null);

  const candidates = useMemo(
    () => filterMentionUsers(users, mentionMatch?.query || "", currentUser),
    [users, mentionMatch?.query, currentUser]
  );

  const syncMention = useCallback((text: string, cursor: number) => {
    const m = activeMention(text, cursor);
    setMentionMatch(m);
    setMentionIdx(0);
  }, []);

  const pick = useCallback(
    (email: string) => {
      if (!mentionMatch) return;
      const next = insertMention(value, mentionMatch, email);
      onChange(next);
      setMentionMatch(null);
      setMentionIdx(0);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
        const pos = next.length;
        inputRef.current?.setSelectionRange(pos, pos);
      });
    },
    [mentionMatch, onChange, value]
  );

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (mentionMatch && candidates.length) {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setMentionIdx((i) => (i + 1) % candidates.length);
        return;
      }
      if (e.key === "ArrowUp") {
        e.preventDefault();
        setMentionIdx((i) => (i - 1 + candidates.length) % candidates.length);
        return;
      }
      if (e.key === "Enter" || e.key === "Tab") {
        e.preventDefault();
        pick(candidates[mentionIdx].email);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault();
        setMentionMatch(null);
        return;
      }
    }
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && value.trim()) onSend();
    }
  };

  const showPicker = !!mentionMatch && candidates.length > 0;

  return (
    <div className="relative flex-1 min-w-0">
      {showPicker && (
        <div
          className="absolute bottom-full left-0 right-0 mb-1.5 surface border bd2 rounded-xl shadow-lg overflow-hidden z-10 anim-fade"
          style={{ boxShadow: "var(--shadow-lg)" }}
        >
          <div className="px-3 py-1.5 text-[10px] uppercase font-bold muted border-b bd">
            Mention teammate
          </div>
          {candidates.map((u, i) => (
            <button
              key={u.email}
              type="button"
              className={`w-full text-left px-3 py-2 flex items-center gap-2 text-[13px] hover:surface2 ${i === mentionIdx ? "surface2" : ""}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => pick(u.email)}
            >
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold flex-shrink-0"
                style={{ background: "var(--accent)" }}
              >
                {(u.name || u.email)[0]?.toUpperCase()}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold txt truncate">{u.name || u.email.split("@")[0]}</span>
                <span className="block text-[11px] muted truncate">{u.email}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      <input
        ref={inputRef}
        className="inp w-full !py-2 text-[13px]"
        placeholder={placeholder}
        value={value}
        disabled={disabled || sending}
        onChange={(e) => {
          onChange(e.target.value);
          syncMention(e.target.value, e.target.selectionStart ?? e.target.value.length);
        }}
        onKeyDown={onKeyDown}
        onClick={(e) => syncMention(value, e.currentTarget.selectionStart ?? value.length)}
        onFocus={(e) => syncMention(value, e.selectionStart ?? value.length)}
        onBlur={() => setTimeout(() => setMentionMatch(null), 120)}
      />
      <div className="text-[10px] muted mt-1 px-0.5">Type @ to mention someone</div>
    </div>
  );
}

export function ChatSendButton({
  disabled,
  sending,
  onClick,
}: {
  disabled?: boolean;
  sending?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="btn btn-primary !px-3 self-start"
      disabled={disabled || sending}
      onClick={onClick}
      title="Send"
    >
      {sending ? (
        <span className="inline-block w-4 h-4 border-2 border-white/30 border-t-white rounded-full anim-spin" />
      ) : (
        <Icon name="FiSend" size={16} />
      )}
    </button>
  );
}
