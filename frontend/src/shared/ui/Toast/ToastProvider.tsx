import { useCallback, useEffect, useRef, useState } from "react";
import { realtimeBus, type ToastPayload } from "@/features/realtime";
import { Icon } from "../Icon";

type ToastItem = ToastPayload & { id: number };

const AUTO_DISMISS_MS = 8000;

export function ToastProvider() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [hovered, setHovered] = useState<number | null>(null);
  const timers = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());

  const clearTimer = useCallback((id: number) => {
    const t = timers.current.get(id);
    if (t) {
      clearTimeout(t);
      timers.current.delete(id);
    }
  }, []);

  const dismiss = useCallback(
    (id: number) => {
      clearTimer(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    },
    [clearTimer]
  );

  const scheduleDismiss = useCallback(
    (id: number) => {
      clearTimer(id);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), AUTO_DISMISS_MS)
      );
    },
    [clearTimer, dismiss]
  );

  const push = useCallback(
    (payload: ToastPayload) => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev.slice(-4), { ...payload, id }]);
      scheduleDismiss(id);
    },
    [scheduleDismiss]
  );

  useEffect(() => {
    return realtimeBus.subscribe({ toast: push });
  }, [push]);

  useEffect(() => {
    const map = timers.current;
    return () => {
      map.forEach((t) => clearTimeout(t));
      map.clear();
    };
  }, []);

  if (!toasts.length) return null;

  return (
    <div className="fixed top-4 right-4 z-[100] flex flex-col gap-2 pointer-events-none max-w-[min(100vw-2rem,380px)]">
      {toasts.map((t) => (
        <div
          key={t.id}
          role="button"
          tabIndex={0}
          className="pointer-events-auto anim-toast border bd2 rounded-xl shadow-lg px-4 py-3 flex gap-3 items-start text-left w-full transition-colors cursor-pointer"
          style={{
            boxShadow: "var(--shadow-lg)",
            // Pause auto-dismiss while hovering so the text stays readable.
            background: hovered === t.id ? "var(--panel2)" : "var(--panel)",
          }}
          onMouseEnter={() => {
            setHovered(t.id);
            clearTimer(t.id);
          }}
          onMouseLeave={() => {
            setHovered((h) => (h === t.id ? null : h));
            scheduleDismiss(t.id);
          }}
          onFocus={() => clearTimer(t.id)}
          onBlur={() => scheduleDismiss(t.id)}
          onClick={() => {
            if (t.kind === "mention") realtimeBus.requestOpenChat({ tab: "global" });
            dismiss(t.id);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              if (t.kind === "mention") realtimeBus.requestOpenChat({ tab: "global" });
              dismiss(t.id);
            }
          }}
        >
          <div
            className="w-9 h-9 rounded-lg flex items-center justify-center text-white flex-shrink-0"
            style={{ background: "var(--accent)" }}
          >
            <Icon name={t.kind === "mention" ? "FiAtSign" : "FiBell"} size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-sm txt truncate">{t.title || "Notification"}</div>
            {t.body && (
              <div className="text-[12px] txt opacity-80 mt-0.5 whitespace-pre-wrap break-words">
                {t.body}
              </div>
            )}
            {t.kind === "mention" && (
              <div className="text-[10px] mt-1 font-semibold" style={{ color: "var(--accent)" }}>
                Tap to open chat
              </div>
            )}
          </div>
          <button
            type="button"
            className="btn !p-1 !border-0 flex-shrink-0"
            onClick={(e) => {
              e.stopPropagation();
              dismiss(t.id);
            }}
          >
            <Icon name="FiX" size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
