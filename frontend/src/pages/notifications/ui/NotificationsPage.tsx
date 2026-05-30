import type { Item } from "@/entities/item";
import { buildNotifications } from "@/features/workspace/lib/notifications";
import { TypeChip, StatusChip, Empty, Icon } from "@/shared/ui";
import { esc } from "@/shared/lib/format";
import { projectNameOf } from "@/shared/lib/items/tree";

type Props = {
  items: Item[];
  user: string;
  openItem: (id: string) => void;
};

export function NotificationsPage({ items, user, openItem }: Props) {
  const notis = buildNotifications(items, user);

  if (!notis.length)
    return <Empty icon="FiBell" title="All clear" sub="No overdue, blocked, or critical items." />;

  return (
    <div className="anim-fade card overflow-hidden">
      {notis.map((n, i) => (
        <div
          key={i}
          onClick={() => openItem(n.item.id)}
          className="flex items-center gap-3 px-4 py-3 border-b bd last:border-0 cursor-pointer hoverrow"
        >
          <span
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: n.color + "1f", color: n.color }}
          >
            <Icon name={n.icon} size={16} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="font-semibold text-[13.5px] truncate txt">{esc(n.item.title)}</div>
            <div className="muted text-xs flex items-center gap-2">
              <span style={{ color: n.color }} className="font-semibold">
                {n.text}
              </span>{" "}
              · {esc(projectNameOf(items, n.item.id))}{" "}
              {n.item.assignee === user && (
                <span
                  className="px-1.5 rounded"
                  style={{ background: "var(--accent-soft)", color: "var(--accent)" }}
                >
                  you
                </span>
              )}
            </div>
          </div>
          <TypeChip t={n.item.type} />
          <StatusChip s={n.item.status} />
        </div>
      ))}
    </div>
  );
}
