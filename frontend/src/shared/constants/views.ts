export type ViewId =
  | "dashboard"
  | "tree"
  | "graph"
  | "board"
  | "timeline"
  | "mytasks"
  | "bugs"
  | "sprint"
  | "notes"
  | "notifications"
  | "comments"
  | "logs"
  | "server"
  | "settings";

export const VIEWS: {
  id: ViewId;
  label: string;
  icon: string;
  grp: "main" | "work" | "system";
}[] = [
  { id: "dashboard", label: "Dashboard", icon: "FiGrid", grp: "main" },
  { id: "tree", label: "Project Tree", icon: "FiGitBranch", grp: "main" },
  { id: "graph", label: "Project Map", icon: "FiShare2", grp: "main" },
  { id: "board", label: "Board", icon: "FiColumns", grp: "main" },
  { id: "timeline", label: "Timeline", icon: "FiCalendar", grp: "main" },
  { id: "mytasks", label: "My Tasks", icon: "FiCheckSquare", grp: "work" },
  { id: "bugs", label: "Bugs & Issues", icon: "FiAlertOctagon", grp: "work" },
  { id: "sprint", label: "Sprints", icon: "FiZap", grp: "work" },
  { id: "notes", label: "My Notes", icon: "FiBookOpen", grp: "work" },
  { id: "notifications", label: "Notifications", icon: "FiBell", grp: "work" },
  { id: "comments", label: "Comments", icon: "FiMessageSquare", grp: "work" },
  { id: "logs", label: "Activity Log", icon: "FiFileText", grp: "system" },
  { id: "server", label: "Server Info", icon: "FiServer", grp: "system" },
  { id: "settings", label: "Settings", icon: "FiSettings", grp: "system" },
];
