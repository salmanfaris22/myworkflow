import { useEffect, useMemo, useState } from "react";
import type { Item } from "@/entities/item";
import { STATUSES, STATUS_COLORS } from "@/shared/constants";
import { STORAGE_KEYS } from "@/shared/constants/storageKeys";
import { Icon, TypeChip, PrioChip, Modal, Empty } from "@/shared/ui";
import { esc, fmtDate } from "@/shared/lib/format";
import { byId } from "@/shared/lib/items/tree";

type ReorderEntry = { id: string; order: number; status: string };

type Props = {
  items: Item[];
  user: string;
  openItem: (id: string) => void;
  onReorder: (list: ReorderEntry[]) => void;
};

function boardStorageKey(user: string) {
  return `${STORAGE_KEYS.board}:${user || "anon"}`;
}

function loadBoard(user: string): string[] {
  try {
    const raw = localStorage.getItem(boardStorageKey(user));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function BoardPage({ items, user, openItem, onReorder }: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [ids, setIds] = useState<string[]>(() => loadBoard(user));

  // Reload selection when the logged-in user changes.
  useEffect(() => setIds(loadBoard(user)), [user]);

  // Persist the user's hand-picked board whenever it changes.
  useEffect(() => {
    localStorage.setItem(boardStorageKey(user), JSON.stringify(ids));
  }, [ids, user]);

  const idSet = useMemo(() => new Set(ids), [ids]);
  const work = items.filter((i) => i.type !== "project");
  // Only tasks the user has explicitly imported onto the board are shown.
  const onBoard = work.filter((i) => idSet.has(i.id));

  const addToBoard = (id: string) => setIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  const removeFromBoard = (id: string) => setIds((prev) => prev.filter((x) => x !== id));

  const drop = (status: string, beforeId: string | null) => {
    if (!dragId) return;
    const col = onBoard
      .filter((i) => i.status === status && i.id !== dragId)
      .sort((a, b) => a.order - b.order);
    let idx = beforeId ? col.findIndex((i) => i.id === beforeId) : col.length;
    if (idx < 0) idx = col.length;
    const dragged = byId(items, dragId);
    if (!dragged) return;
    const ordered = [...col.slice(0, idx), dragged, ...col.slice(idx)];
    onReorder(ordered.map((i, n) => ({ id: i.id, order: n, status })));
    setDragId(null);
    setOver(null);
  };

  const available = work
    .filter((i) => !idSet.has(i.id))
    .sort((a, b) => a.title.localeCompare(b.title));

  return (
    <div className="anim-fade">
      <div className="flex items-center mb-3.5 gap-2">
        <span className="text-xs muted">
          {onBoard.length} task{onBoard.length === 1 ? "" : "s"} on your board
        </span>
        <button
          type="button"
          className="btn btn-primary ml-auto text-xs"
          onClick={() => setPicking(true)}
        >
          <Icon name="FiPlus" size={14} /> Add tasks
        </button>
      </div>

      {onBoard.length === 0 ? (
        <Empty
          icon="FiColumns"
          title="Your board is empty"
          sub="Import tasks with “Add tasks” — only the ones you pick show up here."
        />
      ) : (
        <div className="flex gap-3.5 overflow-x-auto pb-2.5 items-start">
          {STATUSES.map((s) => {
            const list = onBoard.filter((i) => i.status === s).sort((a, b) => a.order - b.order);
            return (
              <div
                key={s}
                className="rounded-xl w-[280px] flex-shrink-0 flex flex-col surface2 border bd"
                style={{ maxHeight: "calc(100vh - 150px)" }}
              >
                <div className="px-3.5 py-3 font-semibold text-[13px] flex items-center gap-2 txt">
                  <span className="w-2 h-2 rounded-full" style={{ background: STATUS_COLORS[s] }} />
                  {s}
                  <span
                    className="ml-auto rounded-full px-2 text-[11px]"
                    style={{ background: "var(--line)" }}
                  >
                    {list.length}
                  </span>
                </div>
                <div
                  className={
                    "px-2.5 pb-2.5 overflow-y-auto flex flex-col gap-2 min-h-[60px] flex-1 rounded-lg " +
                    (over === s ? "ring-2 ring-inset" : "")
                  }
                  style={over === s ? { boxShadow: "inset 0 0 0 2px var(--accent)" } : {}}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOver(s);
                  }}
                  onDragLeave={() => setOver((o) => (o === s ? null : o))}
                  onDrop={() => drop(s, null)}
                >
                  {list.map((i) => {
                    const parent = byId(items, i.parentId);
                    return (
                      <div
                        key={i.id}
                        draggable
                        onClick={() => openItem(i.id)}
                        onDragStart={() => setDragId(i.id)}
                        onDragEnd={() => {
                          setDragId(null);
                          setOver(null);
                        }}
                        onDrop={(e) => {
                          e.stopPropagation();
                          drop(s, i.id);
                        }}
                        onDragOver={(e) => e.preventDefault()}
                        className={
                          "group surface border bd2 rounded-lg p-[11px] shadow-sm cursor-grab active:cursor-grabbing " +
                          (dragId === i.id ? "opacity-40" : "")
                        }
                      >
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <TypeChip t={i.type} />
                          <PrioChip p={i.priority} />
                          <button
                            type="button"
                            className="ml-auto muted hover:text-[#e5484d] opacity-0 group-hover:opacity-100 transition-opacity"
                            title="Remove from board"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeFromBoard(i.id);
                            }}
                          >
                            <Icon name="FiX" size={14} />
                          </button>
                        </div>
                        <div className="font-semibold text-[13px] my-1.5 leading-snug txt">
                          {esc(i.title)}
                        </div>
                        <div className="flex items-center gap-1.5 flex-wrap muted text-xs">
                          {parent && (
                            <span className="flex items-center gap-1 truncate">
                              <Icon name="FiCornerDownRight" size={11} />
                              {esc(parent.title)}
                            </span>
                          )}
                          {i.dueDate && (
                            <span className="ml-auto flex items-center gap-1">
                              <Icon name="FiCalendar" size={11} />
                              {fmtDate(i.dueDate)}
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {picking && (
        <Modal title="Add tasks to your board" onClose={() => setPicking(false)} wide>
          {available.length === 0 ? (
            <div className="muted text-sm py-6 text-center">
              Every task is already on your board.
            </div>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto flex flex-col gap-1.5">
              {available.map((i) => (
                <button
                  key={i.id}
                  type="button"
                  onClick={() => addToBoard(i.id)}
                  className="flex items-center gap-2.5 px-3 py-2 border bd rounded-lg surface2 cursor-pointer hoverrow text-left"
                >
                  <TypeChip t={i.type} />
                  <PrioChip p={i.priority} />
                  <span className="flex-1 font-semibold text-[13px] truncate txt">
                    {esc(i.title)}
                  </span>
                  <span
                    className="w-2 h-2 rounded-full flex-shrink-0"
                    style={{ background: STATUS_COLORS[i.status] }}
                  />
                  <Icon name="FiPlus" size={15} className="muted" />
                </button>
              ))}
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
