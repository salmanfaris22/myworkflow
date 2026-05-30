import type { Item } from "@/entities/item";
import { TypeChip, PrioChip, StatusChip, ProgressBar as Bar, TableWrap, Td, Empty } from "@/shared/ui";
import { esc, fmtDate } from "@/shared/lib/format";
import { projectNameOf } from "@/shared/lib/items/tree";

type Props = {
  items: Item[];
  user: string;
  openItem: (id: string) => void;
};

const order: Record<string, number> = { Critical: 0, High: 1, Medium: 2, Low: 3 };

export function MyTasksPage({ items, user, openItem }: Props) {
  const mine = items
    .filter((i) => i.assignee === user && i.status !== "Done" && i.type !== "project")
    .sort(
      (a, b) =>
        (order[a.priority] ?? 99) - (order[b.priority] ?? 99) ||
        new Date(a.dueDate || "2999").getTime() - new Date(b.dueDate || "2999").getTime()
    );

  return (
    <div className="anim-fade">
      <TableWrap head={["Title", "Type", "Priority", "Status", "Project", "Due", "Progress"]}>
        {mine.length ? (
          mine.map((i) => (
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
              <Td>{fmtDate(i.dueDate)}</Td>
              <Td className="!w-[120px]">
                <Bar p={i.progress} />
              </Td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={7}>
              <Empty icon="FiCheckCircle" title="No open tasks assigned to you" sub="" />
            </td>
          </tr>
        )}
      </TableWrap>
    </div>
  );
}
