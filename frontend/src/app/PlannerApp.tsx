import { useCallback, useEffect, useMemo, useState } from "react";
import { Routes, Route, Navigate, useNavigate, useLocation, useSearchParams } from "react-router-dom";
import type { Item } from "@/entities/item";
import type { Sprint } from "@/entities/sprint";
import type { ViewId } from "@/shared/constants";
import { VIEWS } from "@/shared/constants";
import { ROUTE_PATHS, SEARCH_PATH, pathForView, viewFromPath } from "@/shared/constants/routes";
import { STORAGE_KEYS } from "@/shared/constants/storageKeys";
import { roots, byId } from "@/shared/lib/items/tree";
import { buildNotifications } from "@/features/workspace/lib/notifications";
import { useWorkspace } from "@/features/workspace/model/useWorkspace";
import { createItem, deleteItem, reorderItems, updateItem } from "@/features/item/api/items";
import {
  createComment,
  deleteComment,
  updateComment,
} from "@/features/comment/api/comments";
import { exportCSV, exportJson, printPDF } from "@/features/export/lib/export";
import { realtimeBus, RealtimeProvider } from "@/features/realtime";
import { http } from "@/shared/lib/http/client";
import { DashboardPage } from "@/pages/dashboard";
import { TreePage } from "@/pages/tree";
import { GraphPage } from "@/pages/graph";
import { BoardPage } from "@/pages/board";
import { TimelinePage } from "@/pages/timeline";
import { MyTasksPage } from "@/pages/mytasks";
import { BugsPage } from "@/pages/bugs";
import { SprintPage } from "@/pages/sprint";
import { NotesPage } from "@/pages/notes";
import { NotificationsPage } from "@/pages/notifications";
import { CommentsPage } from "@/pages/comments";
import { LogsPage } from "@/pages/logs";
import { ServerPage } from "@/pages/server";
import { SettingsPage } from "@/pages/settings";
import { SearchPage } from "@/pages/search";
import { Sidebar } from "@/widgets/sidebar/ui/Sidebar";
import { AppHeader } from "@/widgets/layout/ui/AppHeader";
import { ItemDrawer } from "@/widgets/item-drawer/ui/ItemDrawer";
import { CreateItemModal } from "@/widgets/modals/ui/CreateItemModal";
import { ReleaseModal } from "@/widgets/modals/ui/ReleaseModal";
import { LiveChatWidget } from "@/widgets/live-chat";
import { ToastProvider } from "@/shared/ui/Toast/ToastProvider";

type MenuKind = "export" | "new" | null;

type ServerBrief = {
  status: string;
  dbConnected: boolean;
  uptimeSeconds: number;
  databaseBytes: number;
};

type Props = {
  userEmail: string;
  onLogout: () => void;
};

export function PlannerApp(props: Props) {
  return (
    <RealtimeProvider>
      <PlannerAppContent {...props} />
    </RealtimeProvider>
  );
}

function PlannerAppContent({ userEmail, onLogout }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { state, logs, loading, setLoading, loadAll } = useWorkspace(onLogout);

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem(STORAGE_KEYS.theme) || "light");
  const [menu, setMenu] = useState<MenuKind>(null);
  const [createFor, setCreateFor] = useState<string | null>(null);
  const [releaseModal, setReleaseModal] = useState(false);
  const [serverBrief, setServerBrief] = useState<ServerBrief | null>(null);

  const view = viewFromPath(location.pathname);
  const searchQuery = searchParams.get("q") || "";
  const graphScope = searchParams.get("project") || "";

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    setLoading(true);
    loadAll();
  }, [loadAll, setLoading]);

  useEffect(() => {
    return realtimeBus.subscribe({
      workspace: () => {
        loadAll();
      },
    });
  }, [loadAll]);

  useEffect(() => {
    http
      .get<{
        status?: string;
        dbConnected?: boolean;
        uptimeSeconds?: number;
        storage?: { databaseBytes?: number };
      }>("/server")
      .then((r) => {
        setServerBrief({
          status: r.data.status || "online",
          dbConnected: r.data.dbConnected !== false,
          uptimeSeconds: r.data.uptimeSeconds || 0,
          databaseBytes: r.data.storage?.databaseBytes || 0,
        });
      })
      .catch(() => {});
  }, []);

  const items = state.items;
  const sprints = state.sprints;
  const releases = state.releases;
  const user = userEmail;

  const notifCount = useMemo(
    () => buildNotifications(items, user).filter((n) => n.kind !== "due").length,
    [items, user]
  );

  const badges = useMemo(
    () => ({
      mytasks: items.filter(
        (i) => i.assignee === user && i.status !== "Done" && i.type !== "project"
      ).length,
      bugs: items.filter(
        (i) => (i.type === "bug" && i.status !== "Done") || i.status === "Blocked"
      ).length,
      notifications: notifCount,
    }),
    [items, user, notifCount]
  );

  const projects = roots(items);
  const title =
    location.pathname === SEARCH_PATH
      ? "Search"
      : VIEWS.find((v) => v.id === view)?.label || view;

  const setQuery = useCallback(
    (q: string) => {
      if (q.trim()) {
        navigate(`${SEARCH_PATH}?q=${encodeURIComponent(q.trim())}`);
      } else if (location.pathname === SEARCH_PATH) {
        navigate("/");
      } else {
        setSearchParams((prev) => {
          prev.delete("q");
          return prev;
        });
      }
    },
    [navigate, location.pathname, setSearchParams]
  );

  const setGraphScope = useCallback(
    (scope: string) => {
      if (scope) {
        setSearchParams({ project: scope });
      } else {
        setSearchParams({});
      }
    },
    [setSearchParams]
  );

  const saveItem = async (d: Item) => {
    if (d.status === "Done") d.progress = 100;
    await updateItem(d.id, d);
    await loadAll();
    setDrawerId(null);
  };

  const deleteItemHandler = async (d: Item) => {
    if (!confirm(`Delete "${d.title}" and all its sub-items?`)) return;
    await deleteItem(d.id);
    await loadAll();
    setDrawerId(null);
  };

  const addSub = async (parentId: string, type: string, title: string) => {
    await createItem({
      title,
      type,
      parentId,
      status: "Todo",
      priority: "Medium",
      assignee: user,
    });
    await loadAll();
  };

  const addRelated = async (id: string, rid: string) => {
    const it = byId(items, id);
    if (!it) return;
    await updateItem(id, { ...it, relatedIds: [...(it.relatedIds || []), rid] });
    await loadAll();
  };

  const addComment = async (itemId: string, text: string, parentId = "") => {
    await createComment(itemId, text, parentId);
    await loadAll();
  };

  const onReply = (itemId: string, parentId: string, text: string) =>
    addComment(itemId, text, parentId);

  const editComment = async (id: string, text: string) => {
    await updateComment(id, { text });
    await loadAll();
  };

  const delComment = async (id: string) => {
    if (!confirm("Delete this comment (and its replies)?")) return;
    await deleteComment(id);
    await loadAll();
  };

  const resolveComment = async (id: string, resolved: boolean) => {
    await updateComment(id, { resolved });
    await loadAll();
  };

  const reorder = async (list: { id: string; order: number; status?: string }[]) => {
    await reorderItems(list);
    await loadAll();
  };

  const newSprint = async () => {
    const today = new Date().toISOString().slice(0, 10);
    await http.post("/sprints", {
      name: "New sprint",
      goal: "",
      startDate: today,
      state: "upcoming",
    });
    await loadAll();
  };

  const saveSprint = async (sprint: Sprint) => {
    await http.post("/sprints", sprint);
    await loadAll();
  };

  const deleteSprint = async (id: string) => {
    if (!confirm("Delete this sprint? Its items will be unassigned from it.")) return;
    await http.delete(`/sprints/${id}`);
    await loadAll();
  };

  const createItemHandler = async (type: string, name: string, modules: string[]) => {
    setCreateFor(null);
    const data = await createItem({
      title: name || "New " + type.replace(/_/g, " "),
      type,
      status: "Backlog",
      priority: "Medium",
      assignee: user,
    });
    if (type === "project" && modules.length) {
      let o = 0;
      for (const mn of modules) {
        await createItem({
          title: mn,
          type: "module",
          parentId: data.id,
          status: "Backlog",
          priority: "Medium",
          assignee: user,
          order: o++,
        });
      }
    }
    await loadAll();
    realtimeBus.emitToast({
      kind: "created",
      title: `${type.replace(/_/g, " ")} created`,
      body: data.title,
    });
    setDrawerId(data.id);
  };

  const createRelease = async (rel: {
    name: string;
    date: string;
    projectId: string;
    notes: string;
  }) => {
    setReleaseModal(false);
    await http.post("/releases", rel);
    await loadAll();
  };

  const openInMap = (pid: string) => {
    navigate(`${ROUTE_PATHS.graph}?project=${encodeURIComponent(pid)}`);
  };

  const doImport = async (file: File) => {
    try {
      const txt = await file.text();
      const json = JSON.parse(txt);
      if (!confirm("Import will REPLACE current workspace items. Continue?")) return;
      await http.post("/import", json);
      await loadAll();
    } catch (ex: unknown) {
      const msg =
        (ex as { response?: { data?: { error?: string } } })?.response?.data?.error ||
        (ex as Error).message;
      alert("Import failed: " + msg);
    }
  };

  const vp = {
    items,
    sprints,
    releases,
    logs,
    user,
    openItem: setDrawerId,
  };

  return (
    <div className="flex h-full">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 md:hidden"
          style={{ background: "rgba(0,0,0,.45)" }}
          onClick={() => setMobileOpen(false)}
        />
      )}
      <div
        className={
          "md:static fixed z-40 h-full " + (mobileOpen ? "left-0" : "-left-full md:left-0")
        }
        style={{ transition: "left .26s" }}
      >
        <Sidebar
          user={user}
          onLogout={onLogout}
          collapsed={collapsed}
          badges={badges}
          closeMobile={() => setMobileOpen(false)}
        />
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <AppHeader
          title={title}
          query={location.pathname === SEARCH_PATH ? searchQuery : ""}
          setQuery={setQuery}
          onToggleSidebar={() => {
            setCollapsed((c) => !c);
            setMobileOpen((o) => !o);
          }}
          notificationCount={badges.notifications ?? 0}
          onOpenNotifications={() => navigate(pathForView("notifications"))}
          theme={theme}
          onToggleTheme={() => setTheme(theme === "light" ? "dark" : "light")}
          menu={menu}
          setMenu={setMenu}
          projects={projects}
          customTypes={state.types}
          onExportJson={exportJson}
          onExportCsv={() => exportCSV(items, sprints, releases)}
          onPrintPdf={() => printPDF(items, user)}
          onImport={doImport}
          onCreateType={(t) => {
            setMenu(null);
            setCreateFor(t);
          }}
        />

        <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-app">
          {loading ? (
            <div className="muted text-center py-20">Loading…</div>
          ) : (
            <Routes>
              <Route
                path={SEARCH_PATH}
                element={<SearchPage items={items} query={searchQuery} openItem={setDrawerId} />}
              />
              <Route
                path={ROUTE_PATHS.dashboard}
                element={
                  <DashboardPage
                    {...vp}
                    onImport={doImport}
                    onCreateProject={() => setCreateFor("project")}
                    serverBrief={serverBrief}
                  />
                }
              />
              <Route
                path={ROUTE_PATHS.tree}
                element={<TreePage items={items} openItem={setDrawerId} onOpenInMap={openInMap} />}
              />
              <Route
                path={ROUTE_PATHS.graph}
                element={
                  <GraphPage
                    items={items}
                    openItem={setDrawerId}
                    scope={graphScope}
                    setScope={setGraphScope}
                    projects={projects}
                  />
                }
              />
              <Route
                path={ROUTE_PATHS.board}
                element={
                  <BoardPage items={items} user={user} openItem={setDrawerId} onReorder={reorder} />
                }
              />
              <Route
                path={ROUTE_PATHS.timeline}
                element={
                  <TimelinePage
                    items={items}
                    sprints={sprints}
                    releases={releases}
                    onNewRelease={() => setReleaseModal(true)}
                  />
                }
              />
              <Route
                path={ROUTE_PATHS.mytasks}
                element={<MyTasksPage items={items} user={user} openItem={setDrawerId} />}
              />
              <Route
                path={ROUTE_PATHS.bugs}
                element={<BugsPage items={items} openItem={setDrawerId} />}
              />
              <Route
                path={ROUTE_PATHS.sprint}
                element={
                  <SprintPage
                    items={items}
                    sprints={sprints}
                    openItem={setDrawerId}
                    onNewSprint={newSprint}
                    onSaveSprint={saveSprint}
                    onDeleteSprint={deleteSprint}
                  />
                }
              />
              <Route path={ROUTE_PATHS.notes} element={<NotesPage />} />
              <Route
                path={ROUTE_PATHS.notifications}
                element={<NotificationsPage items={items} user={user} openItem={setDrawerId} />}
              />
              <Route
                path={ROUTE_PATHS.comments}
                element={
                  <CommentsPage
                    state={state}
                    items={items}
                    user={user}
                    openItem={setDrawerId}
                    onEdit={editComment}
                    onDelete={delComment}
                    onResolve={resolveComment}
                    onReply={onReply}
                  />
                }
              />
              <Route path={ROUTE_PATHS.logs} element={<LogsPage logs={logs} />} />
              <Route path={ROUTE_PATHS.server} element={<ServerPage />} />
              <Route
                path={ROUTE_PATHS.settings}
                element={
                  <SettingsPage
                    state={state}
                    user={user}
                    theme={theme}
                    setTheme={setTheme}
                    reload={loadAll}
                  />
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </div>
      </div>

      {drawerId && (
        <ItemDrawer
          id={drawerId}
          items={items}
          sprints={sprints}
          releases={releases}
          users={state.users}
          state={state}
          user={user}
          onClose={() => setDrawerId(null)}
          onSave={saveItem}
          onDelete={deleteItemHandler}
          onAddSub={addSub}
          onAddRelated={addRelated}
          onComment={(itemId, text) => addComment(itemId, text)}
          onEditComment={editComment}
          onDeleteComment={delComment}
          onResolveComment={resolveComment}
          onReply={onReply}
          openItem={setDrawerId}
        />
      )}

      {createFor && (
        <CreateItemModal
          type={createFor}
          onClose={() => setCreateFor(null)}
          onCreate={createItemHandler}
        />
      )}

      {releaseModal && (
        <ReleaseModal
          projects={projects}
          onClose={() => setReleaseModal(false)}
          onCreate={createRelease}
        />
      )}

      <LiveChatWidget userEmail={user} users={state.users} />
      <ToastProvider />
    </div>
  );
}
