import { createContext, useContext, type ReactNode } from "react";
import { useRealtime, type RealtimeConnectionStatus } from "./useRealtime";

type RealtimeContextValue = {
  connected: boolean;
  status: RealtimeConnectionStatus;
  lastError: string | null;
  reconnectAttempt: number;
  reconnect: () => void;
};

const RealtimeContext = createContext<RealtimeContextValue | null>(null);

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const value = useRealtime(true);
  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtimeStatus() {
  const ctx = useContext(RealtimeContext);
  if (!ctx) {
    throw new Error("useRealtimeStatus must be used within RealtimeProvider");
  }
  return ctx;
}

/** Safe outside provider — returns null. */
export function useRealtimeStatusOptional() {
  return useContext(RealtimeContext);
}
