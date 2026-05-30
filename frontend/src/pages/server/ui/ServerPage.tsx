import { useEffect, useState } from "react";
import { Icon, Empty, Td } from "@/shared/ui";
import { WebSocketStatusCard } from "@/features/realtime";
import { fmtTimeMs, fmtBytes, fmtUptime } from "@/shared/lib/format";
import { http } from "@/shared/lib/http/client";

interface TableSize {
  table: string;
  bytes: number;
}

interface StorageInfo {
  engine: string;
  databaseBytes: number;
  tables: TableSize[];
  poolTotalConns: number;
  poolIdleConns: number;
  poolAcquiredConns: number;
  poolMaxConns: number;
}

interface ServerInfo {
  app: string;
  version: string;
  goVersion: string;
  os: string;
  arch: string;
  hostname: string;
  pid: number;
  uptimeSeconds: number;
  numGoroutine: number;
  numCPU: number;
  allocBytes: number;
  sysBytes: number;
  activeSessions: number;
  status?: string;
  dbConnected?: boolean;
  startedAt?: string;
  storage?: Partial<StorageInfo> & Record<string, unknown>;
  appLog?: { path: string; bytes: number };
  websocket?: { connectedClients?: number; connectedUsers?: string[] };
  counts: Record<string, number>;
  now: string;
}

interface MetricsData {
  totalCalls: number;
  avgMs: number;
  byEndpoint: { endpoint: string; count: number; avgMs: number }[];
  recent: { timestamp: string; method: string; path: string; status: number; ms: number; user?: string }[];
}

interface AppLogEntry {
  time: string;
  kind: string;
  user?: string;
  method?: string;
  path?: string;
  query?: string;
  status?: number;
  ms?: number;
  ip?: string;
  requestId?: string;
  message?: string;
}

function num(v: unknown, fallback = 0): number {
  return typeof v === "number" && !Number.isNaN(v) ? v : fallback;
}

function normalizeStorage(raw?: ServerInfo["storage"]): StorageInfo {
  const tables = Array.isArray(raw?.tables)
    ? (raw!.tables as TableSize[]).map((t) => ({
        table: String(t.table ?? ""),
        bytes: num(t.bytes),
      }))
    : [];
  return {
    engine: String(raw?.engine ?? "postgresql"),
    databaseBytes: num(raw?.databaseBytes),
    tables,
    poolTotalConns: num(raw?.poolTotalConns),
    poolIdleConns: num(raw?.poolIdleConns),
    poolAcquiredConns: num(raw?.poolAcquiredConns),
    poolMaxConns: num(raw?.poolMaxConns),
  };
}

function Row({ k, v }: { k: string; v: string | number }) {
  return (
    <div className="flex justify-between py-2 border-b bd last:border-0">
      <span className="muted text-[13px]">{k}</span>
      <span className="font-semibold text-[13px] txt font-mono">{v}</span>
    </div>
  );
}

function StatusPill({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wide"
      style={{
        background: ok ? "rgba(22,163,74,.15)" : "rgba(229,72,77,.15)",
        color: ok ? "#16a34a" : "#e5484d",
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full" style={{ background: "currentColor" }} />
      {label}
    </span>
  );
}

function logLine(e: AppLogEntry): string {
  if (e.kind === "api") {
    const q = e.query ? `?${e.query}` : "";
    const user = e.user || "-";
    return `${e.method} ${e.path}${q} → ${e.status} (${e.ms?.toFixed(2)} ms) user=${user} ip=${e.ip || "-"}`;
  }
  return e.message || e.kind;
}

export function ServerPage() {
  const [info, setInfo] = useState<ServerInfo | null>(null);
  const [metrics, setMetrics] = useState<MetricsData | null>(null);
  const [appLog, setAppLog] = useState<AppLogEntry[]>([]);
  const [logFilter, setLogFilter] = useState("");
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let on = true;
    const q = logFilter.trim();
    http
      .get<ServerInfo>("/server")
      .then((r) => on && setInfo(r.data))
      .catch(() => {});
    http
      .get<MetricsData>("/metrics")
      .then((r) => on && setMetrics(r.data))
      .catch(() => {});
    http
      .get<{ entries: AppLogEntry[] }>("/app-log", { params: { q, limit: 150 } })
      .then((r) => on && setAppLog(r.data.entries || []))
      .catch(() => {});
    return () => {
      on = false;
    };
  }, [tick, logFilter]);

  if (!info) return <Empty icon="FiServer" title="Loading server info…" sub="" />;

  const storage = normalizeStorage(info.storage);
  const serverOk = info.status !== "degraded" && info.dbConnected !== false;
  const dbOk = info.dbConnected !== false;

  return (
    <div className="anim-fade">
      <div className="card p-4 mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 flex-1 min-w-[200px]">
          <Icon name="FiServer" size={18} />
          <div>
            <div className="font-semibold txt">Server status</div>
            <div className="text-xs muted">{info.app} v{info.version}</div>
          </div>
        </div>
        <StatusPill ok={serverOk} label={serverOk ? "Online" : "Degraded"} />
        <StatusPill ok={dbOk} label={dbOk ? "PostgreSQL connected" : "Database offline"} />
        <StatusPill ok={true} label={`Uptime ${fmtUptime(info.uptimeSeconds)}`} />
        <button type="button" className="btn text-xs ml-auto" onClick={() => setTick((t) => t + 1)}>
          <Icon name="FiRefreshCw" size={13} /> Refresh
        </button>
      </div>

      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(300px,1fr))" }}
      >
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
            <Icon name="FiInfo" size={15} /> Application
          </h3>
          <Row k="App" v={info.app + " v" + info.version} />
          <Row k="Go" v={info.goVersion} />
          <Row k="Platform" v={info.os + "/" + info.arch} />
          <Row k="Hostname" v={info.hostname} />
          <Row k="PID" v={info.pid} />
          <Row k="Started" v={info.startedAt ? fmtTimeMs(info.startedAt) : "—"} />
        </div>
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
            <Icon name="FiCpu" size={15} /> Runtime
          </h3>
          <Row k="Uptime" v={fmtUptime(info.uptimeSeconds)} />
          <Row k="Goroutines" v={info.numGoroutine} />
          <Row k="CPUs" v={info.numCPU} />
          <Row k="Memory (alloc)" v={fmtBytes(info.allocBytes)} />
          <Row k="Memory (sys)" v={fmtBytes(info.sysBytes)} />
          <Row k="Active sessions" v={info.activeSessions} />
        </div>
        <WebSocketStatusCard
          serverWs={info.websocket}
          onRefresh={() => setTick((t) => t + 1)}
        />
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
            <Icon name="FiDatabase" size={15} /> Storage (PostgreSQL)
          </h3>
          <Row k="Engine" v={storage.engine} />
          <Row k="Database size" v={fmtBytes(storage.databaseBytes)} />
          <Row
            k="Pool (active / max)"
            v={`${storage.poolAcquiredConns} / ${storage.poolMaxConns}`}
          />
          <Row k="Pool idle" v={storage.poolIdleConns} />
          <Row k="Pool total" v={storage.poolTotalConns} />
          {storage.tables.map((t) => (
            <Row key={t.table} k={t.table} v={fmtBytes(t.bytes)} />
          ))}
        </div>
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
            <Icon name="FiFileText" size={15} /> app.log
          </h3>
          <Row k="File" v={info.appLog?.path || "logs/app.log"} />
          <Row k="Size" v={fmtBytes(info.appLog?.bytes || 0)} />
          <Row k="Lines loaded" v={appLog.length} />
        </div>
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
            <Icon name="FiLayers" size={15} /> Data counts
          </h3>
          {Object.entries(info.counts).map(([k, v]) => (
            <Row key={k} k={k} v={v} />
          ))}
        </div>
      </div>
      {metrics && (
        <div className="grid gap-4 mt-4" style={{ gridTemplateColumns: "1fr 1fr" }}>
          <div className="card p-[18px]">
            <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
              <Icon name="FiActivity" size={15} /> API speed{" "}
              <span className="muted font-normal text-[13px]">
                · {metrics.totalCalls} total · avg {metrics.avgMs} ms
              </span>
            </h3>
            <div className="overflow-hidden rounded-lg border bd">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="text-left text-[11px] uppercase muted px-3 py-2 surface2 font-bold">
                      Endpoint
                    </th>
                    <th className="text-right text-[11px] uppercase muted px-3 py-2 surface2 font-bold">
                      Calls
                    </th>
                    <th className="text-right text-[11px] uppercase muted px-3 py-2 surface2 font-bold">
                      Avg ms
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {(metrics.byEndpoint || []).slice(0, 12).map((r, i) => (
                    <tr key={i}>
                      <Td className="font-mono !text-[12px]">{r.endpoint}</Td>
                      <Td className="text-right">{r.count}</Td>
                      <Td className="text-right font-mono">{r.avgMs}</Td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <div className="card p-[18px]">
            <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
              <Icon name="FiClock" size={15} /> Recent API calls
            </h3>
            <div className="overflow-y-auto" style={{ maxHeight: "280px" }}>
              {(metrics.recent || []).map((r, i) => (
                <div
                  key={i}
                  className="flex items-center gap-2 py-1.5 border-b bd last:border-0 text-[12px]"
                >
                  <span className="font-mono muted w-[92px] flex-shrink-0">
                    {fmtTimeMs(r.timestamp).split(" ").slice(1).join(" ")}
                  </span>
                  <span
                    className="font-bold w-[44px]"
                    style={{ color: r.status >= 400 ? "#e5484d" : "#16a34a" }}
                  >
                    {r.method}
                  </span>
                  <span className="font-mono truncate flex-1 txt">
                    {r.path}
                    {r.user ? <span className="muted ml-1">· {r.user.split("@")[0]}</span> : null}
                  </span>
                  <span
                    className="font-mono font-semibold"
                    style={{ color: r.ms > 50 ? "#d97706" : "var(--muted)" }}
                  >
                    {r.ms} ms
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="card p-[18px] mt-4">
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <h3 className="font-semibold flex items-center gap-2 txt">
            <Icon name="FiTerminal" size={15} /> app.log (API + server)
          </h3>
          <input
            className="inp max-w-sm ml-auto !py-1.5 text-[13px]"
            placeholder="Filter log (user, path, status, IP…)"
            value={logFilter}
            onChange={(e) => setLogFilter(e.target.value)}
          />
        </div>
        <div
          className="rounded-lg border bd surface2 p-3 overflow-y-auto font-mono text-[11.5px] leading-relaxed"
          style={{ maxHeight: "320px" }}
        >
          {appLog.length ? (
            appLog.map((e, i) => (
              <div key={i} className="py-0.5 border-b bd last:border-0">
                <span className="muted">{fmtTimeMs(e.time)}</span>{" "}
                <span
                  className={
                    e.status && e.status >= 400
                      ? "text-red-500"
                      : e.kind === "event"
                        ? "text-violet-500"
                        : "txt"
                  }
                >
                  {logLine(e)}
                </span>
              </div>
            ))
          ) : (
            <span className="muted">No log lines match.</span>
          )}
        </div>
      </div>
      <div className="muted text-xs mt-3 font-mono">server time: {fmtTimeMs(info.now)}</div>
    </div>
  );
}
