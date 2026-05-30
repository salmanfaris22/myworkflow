
import type { Item } from "@/entities/item";
import { daysUntil } from "@/shared/lib/format";

export { daysUntil };

export interface Notification {
  kind: string;
  item: Item;
  icon: string;
  color: string;
  text: string;
}

export function buildNotifications(items: Item[], user: string): Notification[] {
  const out: Notification[] = [];
  items.forEach((i) => {
    if (i.status === "Done") return;
    const du = daysUntil(i.dueDate);
    if (du !== null && du < 0)
      out.push({
        kind: "overdue",
        item: i,
        icon: "FiAlertTriangle",
        color: "#e5484d",
        text: `Overdue by ${-du}d`,
      });
    else if (du !== null && du <= 3)
      out.push({ kind: "due", item: i, icon: "FiClock", color: "#d97706", text: `Due in ${du}d` });
    if (i.status === "Blocked")
      out.push({ kind: "blocked", item: i, icon: "FiSlash", color: "#e5484d", text: "Blocked" });
    if (i.priority === "Critical")
      out.push({ kind: "critical", item: i, icon: "FiZap", color: "#dc2626", text: "Critical priority" });
  });
  out.sort((a, b) => (a.item.assignee === user ? -1 : 0) - (b.item.assignee === user ? -1 : 0));
  return out;
}

// re-export daysUntil for tree - fix format.ts to export daysUntil