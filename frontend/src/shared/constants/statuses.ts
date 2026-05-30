export const STATUSES = [
  "Backlog",
  "Todo",
  "In Progress",
  "Review",
  "Testing",
  "Done",
  "Blocked",
] as const;

export type Status = (typeof STATUSES)[number];

export const STATUS_COLORS: Record<string, string> = {
  Backlog: "#94a3b8",
  Todo: "#64748b",
  "In Progress": "#3b6ef6",
  Review: "#8b5cf6",
  Testing: "#0891b2",
  Done: "#16a34a",
  Blocked: "#e5484d",
};
