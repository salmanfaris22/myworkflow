import { useRef } from "react";
import { Link } from "react-router-dom";
import type { Item } from "@/entities/item";
import type { Sprint } from "@/entities/sprint";
import type { LogEntry } from "@/entities/workspace";
import type { ViewId } from "@/shared/constants";
import { VIEWS } from "@/shared/constants";
import { ROUTE_PATHS } from "@/shared/constants/routes";
import { PRIO_COLORS } from "@/shared/constants";
import { Icon, StatusChip, ProgressBar as Bar } from "@/shared/ui";
import { esc, fmtDate, relTime, actionColor, fmtBytes, fmtUptime } from "@/shared/lib/format";
import { roots, computedProgress, dueThisWeek } from "@/shared/lib/items/tree";

type Props = {
  items: Item[];
  sprints: Sprint[];
  logs: LogEntry[];
  user: string;
  openItem: (id: string) => void;
  onImport: (file: File) => void;
  onCreateProject: () => void;
  serverBrief?: {
    status: string;
    dbConnected: boolean;
    uptimeSeconds: number;
    databaseBytes: number;
  } | null;
};

function Stat({
  label,
  num,
  sub,
  color,
}: {
  label: string;
  num: number;
  sub: string;
  color?: string | null;
}) {
  return (
    <div className="card p-[18px]">
      <div className="text-xs muted font-semibold uppercase tracking-wide">{label}</div>
      <div className="text-3xl font-bold mt-1.5 txt" style={color ? { color } : {}}>
        {num}
      </div>
      <div className="text-xs muted mt-0.5">{sub}</div>
    </div>
  );
}

export function DashboardPage({
  items,
  sprints,
  logs,
  user,
  openItem,
  onImport,
  onCreateProject,
  serverBrief,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const projects = roots(items);
  const overall = projects.length
    ? Math.round(
        projects.reduce((a, p) => a + computedProgress(items, p.id), 0) / projects.length
      )
    : 0;
  const active = projects.filter((p) => p.status === "In Progress").length;
  const due = dueThisWeek(items);
  const openBugs = items.filter((i) => i.type === "bug" && i.status !== "Done").length;
  const blocked = items.filter((i) => i.status === "Blocked").length;
  const done = items.filter((i) => i.status === "Done").length;
  const recent = logs.slice(0, 6);
  const sp = sprints.find((s) => s.state === "current");
  const spItems = sp ? items.filter((i) => i.sprintId === sp.id) : [];
  const spDone = spItems.filter((i) => i.status === "Done").length;
  const spPct = spItems.length ? Math.round((spDone / spItems.length) * 100) : 0;

  const mainModules = VIEWS.filter((v) => v.grp === "main" && v.id !== "dashboard");

  return (
    <div className="anim-fade space-y-4">
      <div
        className="card p-6 overflow-hidden relative"
        style={{ background: "linear-gradient(135deg, var(--accent-soft) 0%, var(--panel) 55%)" }}
      >
        <div className="relative z-10">
          <div className="text-xs font-bold uppercase tracking-wider muted mb-1">Welcome back</div>
          <h1 className="text-2xl sm:text-3xl font-bold txt mb-1">
            {user.split("@")[0] || "Team"}
          </h1>
          <p className="muted text-sm max-w-xl">
            Plan projects, track work on the board, and collaborate in live chat — all in one place.
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            <button type="button" className="btn btn-primary" onClick={onCreateProject}>
              <Icon name="FiPlus" size={15} /> New project
            </button>
            <button type="button" className="btn" onClick={() => fileRef.current?.click()}>
              <Icon name="FiUpload" size={15} /> Import JSON
            </button>
            <Link to={ROUTE_PATHS.board} className="btn">
              <Icon name="FiColumns" size={15} /> Open board
            </Link>
          </div>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onImport(f);
            e.target.value = "";
          }}
        />
      </div>

      {serverBrief && (
        <Link to={ROUTE_PATHS.server} className="card p-4 flex flex-wrap items-center gap-3 hoverrow block">
          <Icon name="FiServer" size={18} />
          <span className="font-semibold txt text-sm">Server</span>
          <span
            className="text-[11px] font-bold px-2 py-0.5 rounded-full"
            style={{
              background: serverBrief.dbConnected ? "rgba(22,163,74,.15)" : "rgba(229,72,77,.15)",
              color: serverBrief.dbConnected ? "#16a34a" : "#e5484d",
            }}
          >
            {serverBrief.dbConnected ? "Online" : "DB offline"}
          </span>
          <span className="text-xs muted ml-auto sm:ml-0">
            Uptime {fmtUptime(serverBrief.uptimeSeconds)} · DB {fmtBytes(serverBrief.databaseBytes)}
          </span>
          <span className="text-xs muted">View details →</span>
        </Link>
      )}

      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))" }}
      >
        <div className="card p-[18px]">
          <div className="text-xs muted font-semibold uppercase tracking-wide">Overall progress</div>
          <div className="text-3xl font-bold mt-1.5 txt">{overall}%</div>
          <div className="mt-2.5">
            <Bar p={overall} />
          </div>
          <div className="text-xs muted mt-1">{projects.length} projects</div>
        </div>
        <Stat label="Active projects" num={active} sub={projects.length + " total"} />
        <Stat label="Due this week" num={due.length} sub={blocked + " blocked"} />
        <Stat
          label="Open bugs"
          num={openBugs}
          sub={done + " items done"}
          color={openBugs ? "#e5484d" : null}
        />
      </div>

      <div>
        <h2 className="text-sm font-bold uppercase tracking-wide muted mb-3">Modules</h2>
        <div
          className="grid gap-3"
          style={{ gridTemplateColumns: "repeat(auto-fill,minmax(140px,1fr))" }}
        >
          {mainModules.map((v) => (
            <Link
              key={v.id}
              to={ROUTE_PATHS[v.id as ViewId]}
              className="card p-4 flex flex-col gap-2 hoverrow transition-shadow"
            >
              <Icon name={v.icon} size={20} style={{ color: "var(--accent)" }} />
              <span className="font-semibold text-sm txt">{v.label}</span>
            </Link>
          ))}
          <Link to={ROUTE_PATHS.settings} className="card p-4 flex flex-col gap-2 hoverrow">
            <Icon name="FiSettings" size={20} style={{ color: "var(--accent)" }} />
            <span className="font-semibold text-sm txt">Settings</span>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 grid2" style={{ gridTemplateColumns: "1.2fr 1fr" }}>
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-3.5 flex items-center gap-2 txt">
            <Icon name="FiFolder" size={15} /> Projects
          </h3>
          {projects.length ? (
            projects.slice(0, 6).map((p) => {
              const pr = computedProgress(items, p.id);
              return (
                <div
                  key={p.id}
                  onClick={() => openItem(p.id)}
                  className="flex items-center gap-3 py-2.5 border-b bd last:border-0 cursor-pointer hoverrow px-1 rounded"
                >
                  <div className="font-semibold flex-1 truncate txt">{esc(p.title)}</div>
                  <StatusChip s={p.status} />
                  <div className="w-[38px] text-right font-semibold txt">{pr}%</div>
                </div>
              );
            })
          ) : (
            <div className="text-center py-8 muted">
              <Icon name="FiInbox" size={32} className="mx-auto mb-2 opacity-40" />
              <p className="text-sm">No projects yet</p>
              <button type="button" className="btn btn-primary mt-3 text-xs" onClick={onCreateProject}>
                Create first project
              </button>
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="card p-[18px] border-dashed border-2 bd">
            <h3 className="font-semibold mb-2 flex items-center gap-2 txt">
              <Icon name="FiUpload" size={15} /> Import workspace
            </h3>
            <p className="text-xs muted mb-3">
              Upload a myFlow JSON export to restore projects, tasks, sprints, and comments.
            </p>
            <button type="button" className="btn w-full" onClick={() => fileRef.current?.click()}>
              Choose JSON file…
            </button>
          </div>
          <div className="card p-[18px]">
            <h3 className="font-semibold mb-3 flex items-center gap-2 txt">
              <Icon name="FiZap" size={15} /> Current sprint
            </h3>
            {sp ? (
              <>
                <div className="font-bold mb-1 txt">{esc(sp.name)}</div>
                <Bar p={spPct} />
                <div className="mt-2 text-xs muted">
                  {spDone}/{spItems.length} done
                </div>
                <Link to={ROUTE_PATHS.sprint} className="btn mt-3 text-xs inline-flex">
                  View sprints
                </Link>
              </>
            ) : (
              <p className="muted text-sm">No active sprint</p>
            )}
          </div>
        </div>
      </div>

      <div className="grid gap-4 grid2" style={{ gridTemplateColumns: "1.5fr 1fr" }}>
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-3 flex items-center gap-2 txt">
            <Icon name="FiClock" size={15} /> Recent activity
          </h3>
          <ul className="m-0 p-0 list-none">
            {recent.length ? (
              recent.map((l) => (
                <li
                  key={l.id}
                  className="flex items-center gap-2.5 py-2 border-b bd last:border-0 text-[13px]"
                >
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: actionColor(l.action) }}
                  />
                  <span className="flex-1 truncate txt">
                    <b>{l.user.split("@")[0]}</b> {esc(l.details || l.action)}
                  </span>
                  <span className="muted text-xs">{relTime(l.timestamp)}</span>
                </li>
              ))
            ) : (
              <li className="muted text-sm py-2">No activity yet</li>
            )}
          </ul>
        </div>
        <div className="card p-[18px]">
          <h3 className="font-semibold mb-3 flex items-center gap-2 txt">
            <Icon name="FiCalendar" size={15} /> Due this week
          </h3>
          <ul className="m-0 p-0 list-none">
            {due.length ? (
              due.slice(0, 6).map((i) => (
                <li
                  key={i.id}
                  onClick={() => openItem(i.id)}
                  className="flex items-center gap-2 py-2 border-b bd last:border-0 text-[13px] cursor-pointer hoverrow"
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: PRIO_COLORS[i.priority as keyof typeof PRIO_COLORS] }}
                  />
                  <span className="flex-1 truncate txt">{esc(i.title)}</span>
                  <span className="muted text-xs">{fmtDate(i.dueDate)}</span>
                </li>
              ))
            ) : (
              <li className="muted text-sm py-2">Nothing due 🎉</li>
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}
