import { useState } from "react";
import type { Item } from "@/entities/item";
import {
  Icon,
  TypeChip,
  PrioChip,
  StatusChip,
  ProgressBar as Bar,
  Empty,
} from "@/shared/ui";
import { esc } from "@/shared/lib/format";
import { childrenOf, roots, computedProgress } from "@/shared/lib/items/tree";

type TreeNodeProps = {
  items: Item[];
  it: Item;
  depth: number;
  expanded: Set<string>;
  toggle: (id: string) => void;
  openItem: (id: string) => void;
  onOpenInMap?: (id: string) => void;
};

export function TreeNode({
  items,
  it,
  depth,
  expanded,
  toggle,
  openItem,
  onOpenInMap,
}: TreeNodeProps) {
  const kids = childrenOf(items, it.id);
  const isOpen = expanded.has(it.id);
  const pr = computedProgress(items, it.id);

  return (
    <div>
      <div
        className="flex items-center gap-2.5 py-2.5 border-b bd cursor-pointer hoverrow"
        style={{ paddingLeft: 14 + depth * 22 + "px", paddingRight: "14px" }}
        onClick={() => (kids.length ? toggle(it.id) : openItem(it.id))}
      >
        <span
          className={
            "twist w-[18px] flex items-center justify-center muted flex-shrink-0 " +
            (kids.length ? (isOpen ? "rotate-90" : "") : "opacity-0")
          }
        >
          <Icon name="FiChevronRight" size={14} />
        </span>
        <div className="flex-1 flex items-center gap-2.5 min-w-0">
          <TypeChip t={it.type} />
          <span className="font-semibold truncate txt">{esc(it.title)}</span>
        </div>
        <div className="flex items-center gap-2 flex-shrink-0">
          {kids.length > 0 && <span className="text-[11px] muted">{kids.length}</span>}
          <span className="hidden md:inline">
            <PrioChip p={it.priority} />
          </span>
          <StatusChip s={it.status} />
          <div className="w-[80px] hidden sm:block">
            <Bar p={pr} />
          </div>
          <span className="w-[34px] text-right text-xs font-semibold txt">{pr}%</span>
          {depth === 0 && onOpenInMap && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onOpenInMap(it.id);
              }}
              className="btn !py-1 !px-2 text-xs"
              title="Open in Project Map"
            >
              <Icon name="FiShare2" size={13} />
            </button>
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              openItem(it.id);
            }}
            className="btn !py-1 !px-2.5 text-xs"
          >
            Open
          </button>
        </div>
      </div>
      {isOpen && (
        <div className="anim-fade">
          {kids.map((k) => (
            <TreeNode
              key={k.id}
              items={items}
              it={k}
              depth={depth + 1}
              expanded={expanded}
              toggle={toggle}
              openItem={openItem}
              onOpenInMap={onOpenInMap}
            />
          ))}
        </div>
      )}
    </div>
  );
}

type TreeViewProps = {
  items: Item[];
  openItem: (id: string) => void;
  onOpenInMap?: (id: string) => void;
};

export function TreePage({ items, openItem, onOpenInMap }: TreeViewProps) {
  const [expanded, setExpanded] = useState(() => new Set(roots(items).map((r) => r.id)));
  const toggle = (id: string) =>
    setExpanded((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const r = roots(items);

  if (!r.length)
    return (
      <Empty
        icon="FiGitBranch"
        title="No projects yet"
        sub="Create your first project to start planning."
      />
    );

  return (
    <div className="anim-fade">
      <div className="flex gap-2 mb-3">
        <button
          type="button"
          className="btn text-xs"
          onClick={() => setExpanded(new Set(items.map((i) => i.id)))}
        >
          Expand all
        </button>
        <button type="button" className="btn text-xs" onClick={() => setExpanded(new Set())}>
          Collapse all
        </button>
      </div>
      <div className="card overflow-hidden">
        {r.map((p) => (
          <TreeNode
            key={p.id}
            items={items}
            it={p}
            depth={0}
            expanded={expanded}
            toggle={toggle}
            openItem={openItem}
            onOpenInMap={onOpenInMap}
          />
        ))}
      </div>
    </div>
  );
}
