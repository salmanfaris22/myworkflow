import { env } from "@/shared/config/env";
import { STORAGE_KEYS } from "@/shared/constants/storageKeys";

/** WebSocket URL — dev always uses the Vite/nginx proxy to avoid port mismatches. */
export function wsUrl(): string | null {
  const token = localStorage.getItem(STORAGE_KEYS.token);
  if (!token) return null;

  const q = `token=${encodeURIComponent(token)}`;
  const path = `${env.apiBase}/ws?${q}`;

  if (import.meta.env.DEV) {
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}${path}`;
  }

  if (env.apiUrl) {
    const base = env.apiUrl.replace(/^http/i, "ws").replace(/\/$/, "");
    return `${base}${path}`;
  }

  const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${proto}//${window.location.host}${path}`;
}
