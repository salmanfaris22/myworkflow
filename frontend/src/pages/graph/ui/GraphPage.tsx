import { useMemo, useRef, useState } from "react";
import type { Item } from "@/entities/item";
import { STATUS_COLORS } from "@/shared/constants";
import { Icon, TypeChip, ProgressBar as Bar, Empty } from "@/shared/ui";
import { esc } from "@/shared/lib/format";
import { typeMeta } from "@/shared/lib/typeRegistry";
import { childrenOf, roots, byId, computedProgress } from "@/shared/lib/items/tree";

type GraphNode = {
  id: string;
  x: number;
  y: number;
  item: Item;
  hasKids: boolean;
  expanded: boolean;
};

type Props = {
  items: Item[];
  openItem: (id: string) => void;
  scope: string;
  setScope: (scope: string) => void;
  projects: Item[];
};

export function GraphPage({ items, openItem, scope, setScope, projects }: Props) {
  const [t, setT] = useState({ x: 40, y: 30, s: 1 });
  // Collapsed by default: an empty set means only root project nodes are shown,
  // each with an expand button to reveal its children.
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const drag = useRef<{ px: number; py: number; ox: number; oy: number } | null>(null);
  const NW = 210;
  const NH = 58;
  const COLW = 250;
  const ROWH = 78;
  const PGAP = 46;
  const shown = scope ? roots(items).filter((p) => p.id === scope) : roots(items);

  const toggle = (id: string) =>
    setExpanded((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });

  const allParentIds = useMemo(
    () => items.filter((i) => childrenOf(items, i.id).length).map((i) => i.id),
    [items]
  );

  const { nodes, edges, rels, width, height } = useMemo(() => {
    const nodeMap: Record<string, GraphNode> = {};
    const edgeList: { from: string; to: string }[] = [];
    let yCursor = 0;
    let maxDepth = 0;

    const place = (id: string, depth: number): number => {
      maxDepth = Math.max(maxDepth, depth);
      const kids = childrenOf(items, id);
      const isOpen = expanded.has(id);
      let y: number;
      if (!kids.length || !isOpen) {
        y = yCursor;
        yCursor += ROWH;
      } else {
        const ys = kids.map((k) => place(k.id, depth + 1));
        y = (ys[0] + ys[ys.length - 1]) / 2;
      }
      const item = byId(items, id);
      if (item)
        nodeMap[id] = { id, x: depth * COLW, y, item, hasKids: kids.length > 0, expanded: isOpen };
      if (isOpen) kids.forEach((k) => edgeList.push({ from: id, to: k.id }));
      return y;
    };

    shown.forEach((p) => {
      const before = yCursor;
      place(p.id, 0);
      yCursor = Math.max(yCursor, before) + PGAP;
    });

    const relList: { from: string; to: string }[] = [];
    items.forEach((i) =>
      (i.relatedIds || []).forEach((r) => {
        if (nodeMap[i.id] && nodeMap[r]) relList.push({ from: i.id, to: r });
      })
    );

    return {
      nodes: nodeMap,
      edges: edgeList,
      rels: relList,
      width: (maxDepth + 1) * COLW + 40,
      height: yCursor + 40,
    };
  }, [items, scope, shown, expanded]);

  if (!roots(items).length)
    return (
      <Empty
        icon="FiShare2"
        title="No project map yet"
        sub="Create projects — they appear here as connected nodes."
      />
    );

  if (!shown.length)
    return (
      <Empty
        icon="FiShare2"
        title="Project not found"
        sub="This project was removed or filtered out. Choose another from the list."
      />
    );

  const path = (a: GraphNode, b: GraphNode) => {
    const x1 = a.x + NW;
    const y1 = a.y + NH / 2;
    const x2 = b.x;
    const y2 = b.y + NH / 2;
    const mx = (x1 + x2) / 2;
    return `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
  };

  const relPath = (a: GraphNode, b: GraphNode) => {
    const x1 = a.x + NW / 2;
    const y1 = a.y + NH;
    const x2 = b.x + NW / 2;
    const y2 = b.y + NH;
    const my = Math.max(y1, y2) + 40;
    return `M${x1},${y1} C${x1},${my} ${x2},${my} ${x2},${y2}`;
  };

  const onDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest(".gnode")) return;
    drag.current = { px: e.clientX, py: e.clientY, ox: t.x, oy: t.y };
  };

  const onMove = (e: React.MouseEvent) => {
    const d = drag.current;
    if (!d) return;
    const { px, py, ox, oy } = d;
    setT((v) => ({
      ...v,
      x: ox + (e.clientX - px),
      y: oy + (e.clientY - py),
    }));
  };

  const onUp = () => {
    drag.current = null;
  };

  const zoom = (d: number) =>
    setT((v) => ({ ...v, s: Math.min(1.8, Math.max(0.4, +(v.s + d).toFixed(2))) }));

  return (
    <div
      className="anim-fade card overflow-hidden relative"
      style={{ height: "calc(100vh - 150px)", cursor: drag.current ? "grabbing" : "grab" }}
      onMouseDown={onDown}
      onMouseMove={onMove}
      onMouseUp={onUp}
      onMouseLeave={onUp}
    >
      <div className="absolute top-3 right-3 z-10 flex gap-1.5">
        <button type="button" className="btn !p-2" onClick={() => zoom(0.15)}>
          <Icon name="FiZoomIn" size={15} />
        </button>
        <button type="button" className="btn !p-2" onClick={() => zoom(-0.15)}>
          <Icon name="FiZoomOut" size={15} />
        </button>
        <button type="button" className="btn !p-2" onClick={() => setT({ x: 40, y: 30, s: 1 })}>
          <Icon name="FiMaximize2" size={15} />
        </button>
      </div>
      <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
        <select
          className="inp !py-1.5 !w-auto text-[13px]"
          value={scope}
          onChange={(e) => {
            setScope(e.target.value);
            setT({ x: 40, y: 30, s: 1 });
          }}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <option value="">All projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.title}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="btn !py-1.5 text-[13px]"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setExpanded(new Set(allParentIds))}
        >
          <Icon name="FiPlusSquare" size={14} /> Expand all
        </button>
        <button
          type="button"
          className="btn !py-1.5 text-[13px]"
          onMouseDown={(e) => e.stopPropagation()}
          onClick={() => setExpanded(new Set())}
        >
          <Icon name="FiMinusSquare" size={14} /> Collapse all
        </button>
        <span className="text-xs muted surface2 border bd rounded-lg px-2.5 py-1.5">
          {Object.keys(nodes).length} nodes · dashed = related
        </span>
      </div>
      <div
        style={{
          transform: `translate(${t.x}px,${t.y}px) scale(${t.s})`,
          transformOrigin: "0 0",
          width,
          height,
          position: "relative",
        }}
      >
        <svg
          width={width}
          height={height}
          style={{ position: "absolute", inset: 0, pointerEvents: "none", overflow: "visible" }}
        >
          {edges.map((e, i) => {
            const from = nodes[e.from];
            const to = nodes[e.to];
            if (!from || !to) return null;
            return (
              <path
                key={i}
                d={path(from, to)}
                fill="none"
                stroke="var(--line2)"
                strokeWidth="2"
              />
            );
          })}
          {rels.map((e, i) => {
            const from = nodes[e.from];
            const to = nodes[e.to];
            if (!from || !to) return null;
            return (
              <path
                key={"r" + i}
                d={relPath(from, to)}
                fill="none"
                stroke="#7c4dff"
                strokeWidth="2"
                strokeDasharray="5 5"
                opacity=".7"
              />
            );
          })}
        </svg>
        {Object.values(nodes).map((n) => {
          const it = n.item;
          const m = typeMeta(it.type);
          const pr = computedProgress(items, it.id);
          const done = it.status === "Done";
          const hot = it.priority === "Critical" || it.priority === "High";
          // High/Critical priority items get a red accent so they stand out.
          const accent = hot ? "#e5484d" : m.color;
          return (
            <div
              key={n.id}
              className={`gnode anim-pop rounded-xl p-2.5 absolute ${done ? "" : "surface border bd2 shadow-sm"}`}
              style={{
                left: n.x,
                top: n.y,
                width: NW,
                height: NH,
                borderLeft: `4px solid ${accent}`,
                cursor: "pointer",
                // Completed nodes are flat (no card background) and dimmed.
                background: done ? "var(--bg)" : undefined,
                border: done ? "1px dashed var(--line2)" : undefined,
                opacity: done ? 0.65 : 1,
              }}
              onClick={() => openItem(it.id)}
            >
              <div className="flex items-center gap-1.5">
                <TypeChip t={it.type} />
                {hot && (
                  <span
                    className="text-[9px] font-bold px-1 rounded uppercase"
                    style={{ background: "#e5484d1f", color: "#e5484d" }}
                  >
                    {it.priority}
                  </span>
                )}
                {n.hasKids ? (
                  <button
                    type="button"
                    className="ml-auto w-5 h-5 rounded flex items-center justify-center hover:surface2 muted"
                    title={n.expanded ? "Collapse" : "Expand"}
                    onMouseDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggle(it.id);
                    }}
                  >
                    <Icon name={n.expanded ? "FiChevronDown" : "FiChevronRight"} size={14} />
                  </button>
                ) : null}
                <span
                  className={`${n.hasKids ? "" : "ml-auto"} w-2 h-2 rounded-full flex-shrink-0`}
                  style={{ background: STATUS_COLORS[it.status] }}
                />
              </div>
              <div
                className={`font-semibold text-[12.5px] truncate mt-1 txt ${done ? "line-through" : ""}`}
              >
                {esc(it.title)}
              </div>
              <div className="mt-1">
                <Bar p={pr} />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
