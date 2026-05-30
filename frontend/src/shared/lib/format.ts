export const esc = (s?: string) => s || "";

export function fmtDate(d?: string) {
  if (!d) return "—";
  const x = new Date(d);
  if (isNaN(x.getTime())) return d;
  return x.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

export function fmtTimeMs(ts: string) {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return ts;
  const t = d.toLocaleTimeString(undefined, { hour12: false });
  return (
    d.toLocaleDateString(undefined, { month: "short", day: "numeric" }) +
    " " +
    t +
    "." +
    String(d.getMilliseconds()).padStart(3, "0")
  );
}

export function relTime(ts: string) {
  const d = new Date(ts);
  const s = (Date.now() - d.getTime()) / 1000;
  if (s < 60) return "just now";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400) return Math.floor(s / 3600) + "h ago";
  if (s < 604800) return Math.floor(s / 86400) + "d ago";
  return d.toLocaleDateString();
}

export function fmtSheetTime(ts: string) {
  const d = new Date(ts);
  if (isNaN(d.getTime())) return ts;
  const t = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return t + " Today";
  const y = new Date(now);
  y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return t + " Yesterday";
  return t + " " + d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function fmtBytes(b: number) {
  if (!b) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(b) / Math.log(1024));
  return (b / Math.pow(1024, i)).toFixed(i ? 1 : 0) + " " + u[i];
}

export function fmtUptime(s: number) {
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return [d && d + "d", h && h + "h", m && m + "m", sec + "s"].filter(Boolean).join(" ");
}

export const actionColor = (a: string) =>
  (
    ({
      create: "#16a34a",
      update: "#3b6ef6",
      delete: "#e5484d",
      login: "#8b5cf6",
      comment: "#0891b2",
      import: "#d97706",
      reorder: "#64748b",
      seed: "#94a3b8",
    }) as Record<string, string>
  )[a] || "#94a3b8";

export const AVATAR_COLORS = [
  "#3b6ef6",
  "#7c4dff",
  "#0891b2",
  "#16a34a",
  "#d97706",
  "#dc2626",
  "#db2777",
  "#0ea5e9",
];

export function avatarColor(s: string) {
  let h = 0;
  for (let i = 0; i < (s || "").length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

export function daysUntil(d?: string): number | null {
  if (!d) return null;
  const x = new Date(d);
  if (isNaN(x.getTime())) return null;
  return Math.ceil((x.getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
}
