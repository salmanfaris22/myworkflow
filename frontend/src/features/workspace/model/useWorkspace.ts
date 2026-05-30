import { useCallback, useState } from "react";
import type { WorkspaceState } from "@/entities/workspace/model/types";
import type { LogEntry } from "@/entities/workspace/model/types";
import { mergeCustomTypes } from "@/shared/lib/typeRegistry";
import { fetchLogs, fetchState } from "../api/state";

const empty: WorkspaceState = {
  items: [],
  sprints: [],
  releases: [],
  users: [],
  types: [],
  comments: [],
};

export function useWorkspace(onUnauthorized?: () => void) {
  const [state, setState] = useState<WorkspaceState>(empty);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    try {
      const [s, l] = await Promise.all([fetchState(), fetchLogs()]);
      const st: WorkspaceState = {
        items: s.items || [],
        sprints: s.sprints || [],
        releases: s.releases || [],
        users: s.users || [],
        types: s.types || [],
        comments: s.comments || [],
      };
      mergeCustomTypes(st.types);
      setState(st);
      setLogs(l || []);
    } catch (ex: unknown) {
      const status = (ex as { response?: { status?: number } })?.response?.status;
      if (status === 401) onUnauthorized?.();
    } finally {
      setLoading(false);
    }
  }, [onUnauthorized]);

  return { state, setState, logs, loading, setLoading, loadAll };
}
