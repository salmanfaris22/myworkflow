import type { Item } from "@/entities/item";
import { TypeChip, PrioChip, StatusChip, TableWrap, Td, Empty } from "@/shared/ui";
import { esc } from "@/shared/lib/format";
import { projectNameOf } from "@/shared/lib/items/tree";

type Props = {
  items: Item[];
  query: string;
  openItem: (id: string) => void;
};

export function SearchPage({ items, query, openItem }: Props) {
  const q = query.toLowerCase();
  const res = items.filter((i) =>
    (i.title + " " + (i.description || "") + " " + (i.assignee || "") + " " + i.type)
      .toLowerCase()
      .includes(q)
  );

  return (
    <div className="anim-fade">
      <div className="muted text-sm mb-3">
        {res.length} result(s) for &ldquo;{query}&rdquo;
      </div>
      {res.length ? (
        <TableWrap head={["Title", "Type", "Priority", "Status", "Project", "Assignee"]}>
          {res.map((i) => (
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
            </tr>
          ))}
        </TableWrap>
      ) : (
        <Empty icon="FiSearch" title="No matches" sub="Try a different search." />
      )}
    </div>
  );
}
