import type { Item } from "@/entities/item";

export const childrenOf = (items: Item[], parentId: string) =>
  items
    .filter((i) => i.parentId === parentId)
    .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));

export const roots = (items: Item[]) => childrenOf(items, "");

export const byId = (items: Item[], id: string) => items.find((i) => i.id === id);

export function computedProgress(items: Item[], id: string): number {
  const kids = childrenOf(items, id);
  if (!kids.length) {
    const it = byId(items, id);
    if (!it) return 0;
    return it.status === "Done" ? 100 : it.progress ?? 0;
  }
  return Math.round(
    kids.reduce((acc, c) => acc + computedProgress(items, c.id), 0) / kids.length
  );
}

export function projectOf(items: Item[], id: string): Item | undefined {
  let it = byId(items, id);
  while (it?.parentId) it = byId(items, it.parentId);
  return it;
}

export function projectNameOf(items: Item[], id: string) {
  const p = projectOf(items, id);
  return p ? p.title : "—";
}

import { daysUntil } from "@/shared/lib/format";

export function dueThisWeek(items: Item[]) {
  return items.filter((i) => {
    if (!i.dueDate || i.status === "Done") return false;
    const n = daysUntil(i.dueDate);
    return n !== null && n >= 0 && n <= 7;
  });
}
