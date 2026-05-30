export const PRIORITIES = ["Critical", "High", "Medium", "Low"] as const;

export type Priority = (typeof PRIORITIES)[number];

export const PRIO_COLORS: Record<Priority, string> = {
  Critical: "#e5484d",
  High: "#f76808",
  Medium: "#d4a017",
  Low: "#8b95a5",
};
