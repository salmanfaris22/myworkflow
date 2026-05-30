import type { ReactNode } from "react";
import type { Item } from "@/entities/item";
import { Icon, TypeChip, PrioChip, StatusChip, TableWrap, Td } from "@/shared/ui";
import { esc, fmtDate } from "@/shared/lib/format";
import { projectNameOf } from "@/shared/lib/items/tree";

type Props = {
  items: Item[];
  openItem: (id: string) => void;
};

function Section({
  items,
  title,
  list,
  empty,
}: {
  items: Item[];
  title: ReactNode;
  list: Item[];
  empty: string;
}) {
  return (
    <div className="mb-6">
      <div className="text-[13px] font-bold muted uppercase tracking-wider mb-3 flex items-center gap-2">
        {title} ({list.length})
      </div>
      <TableWrap head={["Title", "Type", "Priority", "Status", "Project", "Assignee", "Due"]}>
        {list.length ? (
          list.map((i) => (
            <tr key={i.id} onClick={() => openItem(i.id)} className="cursor-pointer hoverrow">
              <Td>
                <b>{esc(i.title)}</b>
              </Td>
              <Td>
                <TypeChip t={i.type} />
              </Td>
              <Td>
                <PrioChip p={i.priority} />
              </Td>
              <Td>
                <StatusChip s={i.status} />
              </Td>
              <Td className="muted">{esc(projectNameOf(items, i.id))}</Td>
              <Td className="muted">{(i.assignee || "—").split("@")[0]}</Td>
              <Td>{fmtDate(i.dueDate)}</Td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={7} className="px-3.5 py-3 muted">
              {empty}
            </td>
          </tr>
        )}
      </TableWrap>
    </div>
  );
}

export function BugsPage({ items, openItem }: Props) {
  const bugs = items.filter((i) => i.type === "bug" && i.status !== "Done");
  const critical = items.filter((i) => i.priority === "Critical" && i.status !== "Done");
  const blocked = items.filter((i) => i.status === "Blocked");

  return (
    <div className="anim-fade">
      <Section
        items={items}
        title={
          <>
            <Icon name="FiAlertOctagon" size={14} /> Open bugs
          </>
        }
        list={bugs}
        empty="No open bugs"
      />
      <Section
        items={items}
        title={
          <>
            <Icon name="FiZap" size={14} /> Critical issues
          </>
        }
        list={critical}
        empty="No critical issues"
      />
      <Section
        items={items}
        title={
          <>
            <Icon name="FiSlash" size={14} /> Blocked items
          </>
        }
        list={blocked}
        empty="Nothing blocked"
      />
    </div>
  );
}
