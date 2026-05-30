import type { ViewId } from "./views";

/** Browser URL for each module */
export const ROUTE_PATHS: Record<ViewId, string> = {
  dashboard: "/",
  tree: "/tree",
  graph: "/graph",
  board: "/board",
  timeline: "/timeline",
  mytasks: "/mytasks",
  bugs: "/bugs",
  sprint: "/sprint",
  notes: "/notes",
  notifications: "/notifications",
  comments: "/comments",
  logs: "/logs",
  server: "/server",
  settings: "/settings",
};

export const SEARCH_PATH = "/search";

export function viewFromPath(pathname: string): ViewId {
  const path = pathname.replace(/\/+$/, "") || "/";
  const entry = Object.entries(ROUTE_PATHS).find(([, p]) => p === path);
  return (entry?.[0] as ViewId) || "dashboard";
}

export function pathForView(view: ViewId): string {
  return ROUTE_PATHS[view] ?? "/";
}
