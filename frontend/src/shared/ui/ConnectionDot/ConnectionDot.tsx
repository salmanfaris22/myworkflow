export type ConnectionStatus = "connected" | "connecting" | "reconnecting" | "offline";

type Props = {
  status: ConnectionStatus;
  size?: number;
  className?: string;
  showLabel?: boolean;
};

const LABEL: Record<ConnectionStatus, string> = {
  connected: "Live",
  connecting: "Connecting…",
  reconnecting: "Reconnecting…",
  offline: "Offline",
};

const TITLE: Record<ConnectionStatus, string> = {
  connected: "Real-time updates active",
  connecting: "Connecting to live updates…",
  reconnecting: "Connection lost — retrying automatically",
  offline: "Live updates unavailable — using polling fallback",
};

export function ConnectionDot({ status, size = 8, className = "", showLabel = false }: Props) {
  const color =
    status === "connected" ? "#30a46c" : status === "offline" ? "#8b929d" : "#f5a623";

  return (
    <span className={`inline-flex items-center gap-1.5 ${className}`} title={TITLE[status]}>
      <span
        className={`rounded-full flex-shrink-0 ${status === "connected" ? "conn-dot-live" : status === "offline" ? "" : "conn-dot-pulse"}`}
        style={{ width: size, height: size, background: color }}
      />
      {showLabel && (
        <span className="text-[11px] font-medium" style={{ color }}>
          {LABEL[status]}
        </span>
      )}
    </span>
  );
}
