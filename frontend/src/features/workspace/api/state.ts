import { http } from "@/shared/lib/http/client";
import type { WorkspaceState } from "@/entities/workspace/model/types";
import type { LogEntry } from "@/entities/workspace/model/types";

export async function fetchState() {
  const { data } = await http.get<WorkspaceState>("/state");
  return data;
}

export async function fetchLogs() {
  const { data } = await http.get<LogEntry[]>("/logs");
  return data;
}
