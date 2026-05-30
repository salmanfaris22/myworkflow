import { useRef } from "react";
import type { Item } from "@/entities/item";
import type { ItemType } from "@/entities/item-type";
import { Icon } from "@/shared/ui";
import { typeMeta, allTypeNames } from "@/shared/lib/typeRegistry";

type MenuKind = "export" | "new" | null;

type Props = {
  title: string;
  query: string;
  setQuery: (q: string) => void;
  onToggleSidebar: () => void;
  notificationCount: number;
  onOpenNotifications: () => void;
  theme: string;
  onToggleTheme: () => void;
  menu: MenuKind;
  setMenu: (menu: MenuKind) => void;
  projects: Item[];
  customTypes: ItemType[];
  onExportJson: (projectId?: string) => void;
  onExportCsv: () => void;
  onPrintPdf: () => void;
  onImport: (file: File) => void;
  onCreateType: (type: string) => void;
};

export function AppHeader({
  title,
  query,
  setQuery,
  onToggleSidebar,
  notificationCount,
  onOpenNotifications,
  theme,
  onToggleTheme,
  menu,
  setMenu,
  projects,
  customTypes,
  onExportJson,
  onExportCsv,
  onPrintPdf,
  onImport,
  onCreateType,
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const typeNames = allTypeNames(customTypes);

  return (
    <div className="h-14 surface border-b bd flex items-center gap-2 px-3 sm:px-5 flex-shrink-0 relative">
      <button type="button" onClick={onToggleSidebar} className="btn !border-0 !p-2">
        <Icon name="FiMenu" size={20} />
      </button>
      <h2 className="text-[16px] font-semibold txt hidden sm:block">{title}</h2>
      <div className="flex items-center gap-2 ml-2 flex-1 max-w-sm">
        <div className="relative flex-1">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 muted">
            <Icon name="FiSearch" size={15} />
          </span>
          <input
            className="inp !pl-8"
            placeholder="Search items…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>
      <div className="flex-1" />
      <button
        type="button"
        onClick={onOpenNotifications}
        className="btn !border-0 !p-2 relative"
        title="Notifications"
      >
        <Icon name="FiBell" size={18} />
        {notificationCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 bg-[#e5484d] text-white text-[10px] rounded-full min-w-[16px] h-4 flex items-center justify-center px-1">
            {notificationCount}
          </span>
        )}
      </button>
      <button
        type="button"
        onClick={onToggleTheme}
        className="btn !border-0 !p-2"
        title="Toggle theme"
      >
        <Icon name={theme === "light" ? "FiMoon" : "FiSun"} size={18} />
      </button>

      <div className="relative">
        <button
          type="button"
          onClick={() => setMenu(menu === "export" ? null : "export")}
          className="btn"
        >
          <Icon name="FiShare2" size={15} /> <span className="hidden sm:inline">Export</span>
        </button>
        {menu === "export" && (
          <div className="menu right-0 mt-1" onMouseLeave={() => setMenu(null)}>
            <div className="menu-item" onClick={() => onExportJson()}>
              <Icon name="FiDownload" size={15} /> Full workspace (JSON)
            </div>
            <div className="menu-item" onClick={onExportCsv}>
              <Icon name="FiGrid" size={15} /> Spreadsheet (CSV → Google Sheets)
            </div>
            <div className="px-3 py-1 text-[10px] uppercase muted">Per project (JSON)</div>
            {projects.map((p) => (
              <div key={p.id} className="menu-item" onClick={() => onExportJson(p.id)}>
                <Icon name="FiFolder" size={14} /> {p.title}
              </div>
            ))}
            <div className="border-t bd my-1" />
            <div className="menu-item" onClick={onPrintPdf}>
              <Icon name="FiPrinter" size={15} /> Print / Save as PDF
            </div>
            <div
              className="menu-item"
              onClick={() => {
                setMenu(null);
                fileRef.current?.click();
              }}
            >
              <Icon name="FiUpload" size={15} /> Import JSON…
            </div>
          </div>
        )}
      </div>
      <div className="relative">
        <button
          type="button"
          onClick={() => setMenu(menu === "new" ? null : "new")}
          className="btn btn-primary"
        >
          <Icon name="FiPlus" size={15} /> <span className="hidden sm:inline">New</span>
        </button>
        {menu === "new" && (
          <div className="menu right-0 mt-1" onMouseLeave={() => setMenu(null)}>
            <div className="px-3 py-1 text-[10px] uppercase muted">Create item</div>
            {typeNames.map((t) => {
              const m = typeMeta(t);
              return (
                <div
                  key={t}
                  className="menu-item"
                  onClick={() => {
                    setMenu(null);
                    onCreateType(t);
                  }}
                >
                  <Icon name={m.icon} size={14} style={{ color: m.color }} />{" "}
                  {t.replace(/_/g, " ")}
                </div>
              );
            })}
          </div>
        )}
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
  );
}
