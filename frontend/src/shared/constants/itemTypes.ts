export const BUILTIN_TYPES = {
  project: { color: "#6d4dff", icon: "FiFolder" },
  module: { color: "#0ea5e9", icon: "FiBox" },
  feature: { color: "#16a34a", icon: "FiStar" },
  task: { color: "#475569", icon: "FiCheckSquare" },
  subtask: { color: "#64748b", icon: "FiCornerDownRight" },
  bug: { color: "#dc2626", icon: "FiAlertOctagon" },
  feature_request: { color: "#d97706", icon: "FiZap" },
  improvement: { color: "#7c3aed", icon: "FiTrendingUp" },
} as const;

export type BuiltinType = keyof typeof BUILTIN_TYPES;

export type TypeMeta = { color: string; icon: string };

export const CHILD_TYPE: Record<string, string> = {
  project: "module",
  module: "feature",
  feature: "task",
  task: "subtask",
  subtask: "subtask",
};
