import { NavLink } from "react-router-dom";
import type { ViewId } from "@/shared/constants";
import { VIEWS } from "@/shared/constants";
import { ROUTE_PATHS } from "@/shared/constants/routes";
import { Icon } from "@/shared/ui";

type Badges = Partial<Record<ViewId, number>>;

type Props = {
  user: string;
  onLogout: () => void;
  collapsed: boolean;
  badges: Badges;
  closeMobile?: () => void;
};

export function Sidebar({ user, onLogout, collapsed, badges, closeMobile }: Props) {
  const grp = (g: string, label: string) => {
    const vs = VIEWS.filter((v) => v.grp === g);
    return (
      <div key={g}>
        {!collapsed && (
          <div
            className="text-[10px] uppercase tracking-wider px-3 pt-4 pb-1.5"
            style={{ color: "var(--side-muted)" }}
          >
            {label}
          </div>
        )}
        {vs.map((v) => (
          <NavLink
            key={v.id}
            to={ROUTE_PATHS[v.id]}
            end={v.id === "dashboard"}
            onClick={() => closeMobile?.()}
            className={({ isActive }) =>
              "flex items-center gap-3 px-3 py-2 rounded-lg whitespace-nowrap text-[13.5px] transition-colors " +
              (isActive ? "" : "hover:bg-white/5")
            }
            style={({ isActive }) =>
              isActive
                ? { background: "var(--accent)", color: "#fff" }
                : { color: "var(--side-ink)" }
            }
          >
            <span className="w-[18px] flex items-center justify-center flex-shrink-0">
              <Icon name={v.icon} size={17} />
            </span>
            {!collapsed && <span>{v.label}</span>}
            {!collapsed && (badges[v.id] ?? 0) > 0 && (
              <span className="ml-auto rounded-full px-[7px] text-[11px] bg-white/15">
                {badges[v.id]}
              </span>
            )}
          </NavLink>
        ))}
      </div>
    );
  };

  return (
    <aside
      className={
        "sidebar-w h-full min-h-screen flex flex-col flex-shrink-0 overflow-hidden " +
        (collapsed ? "w-[64px]" : "w-[252px]")
      }
      style={{ background: "var(--side)" }}
    >
      <NavLink
        to="/"
        className="flex items-center gap-2.5 px-4 py-[18px] text-white font-bold text-base whitespace-nowrap"
      >
        <span
          className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 text-white"
          style={{ background: "linear-gradient(135deg,#3b6ef6,#7c4dff)" }}
        >
          <Icon name="FiLayers" size={16} />
        </span>
        {!collapsed && <span>myFlow</span>}
      </NavLink>
      <nav className="flex-1 px-2 overflow-y-auto pb-3">
        {grp("main", "Plan")}
        {grp("work", "Work")}
        {grp("system", "System")}
      </nav>
      <div
        className="p-3 flex items-center gap-2.5 whitespace-nowrap"
        style={{ borderTop: "1px solid rgba(255,255,255,.08)" }}
      >
        <div
          className="w-[30px] h-[30px] rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0"
          style={{ background: "var(--accent)" }}
        >
          {(user[0] || "A").toUpperCase()}
        </div>
        {!collapsed && (
          <div className="text-xs overflow-hidden text-ellipsis" style={{ color: "var(--side-ink)" }}>
            {user.split("@")[0]}
          </div>
        )}
        <button
          type="button"
          onClick={onLogout}
          title="Sign out"
          className="ml-auto flex items-center"
          style={{ color: "var(--side-muted)" }}
        >
          <Icon name="FiLogOut" size={16} />
        </button>
      </div>
    </aside>
  );
}
