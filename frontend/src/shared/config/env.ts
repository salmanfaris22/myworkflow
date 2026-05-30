/** Runtime config from Vite env (see frontend/.env.example). */
export const env = {
  appName: import.meta.env.VITE_APP_NAME ?? "myFlow",
  appVersion: import.meta.env.VITE_APP_VERSION ?? "2.1",
  apiUrl: import.meta.env.VITE_API_URL ?? "",
  apiBase: import.meta.env.VITE_API_BASE ?? "/api",
} as const;

function isLocalApiHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1" || hostname === "0.0.0.0";
}

/**
 * Axios baseURL.
 * In dev, use same-origin `/api` (Vite proxy) unless VITE_API_URL points at a remote API.
 * This keeps Dev Tunnels / LAN access working — the browser must not call localhost:8080 directly.
 */
export function apiBaseURL(): string {
  const base = env.apiBase;
  if (!env.apiUrl) return base;

  if (import.meta.env.DEV) {
    try {
      const u = new URL(env.apiUrl);
      if (isLocalApiHost(u.hostname)) return base;
    } catch {
      return base;
    }
  }

  return env.apiUrl.replace(/\/$/, "") + base;
}
