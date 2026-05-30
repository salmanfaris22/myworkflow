import type { Item } from "@/entities/item";
import type { WorkspaceState } from "@/entities/workspace";
import { CommentThreads } from "@/widgets/comments/ui/CommentThreads";
import { Icon, TypeChip, Empty } from "@/shared/ui";
import { esc } from "@/shared/lib/format";
import { byId } from "@/shared/lib/items/tree";

type Props = {
  state: WorkspaceState;
  items: Item[];
  user: string;
  openItem: (id: string) => void;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  onResolve: (id: string, resolved: boolean) => void;
  onReply: (itemId: string, parentId: string, text: string) => void;
};

export function CommentsPage({
  state,
  items,
  user,
  openItem,
  onEdit,
  onDelete,
  onResolve,
  onReply,
}: Props) {
  const all = state.comments || [];

  if (!all.length)
    return (
      <Empty
        icon="FiMessageSquare"
        title="No comments yet"
        sub="Open any item and add a comment — they all collect here."
      />
    );

  const byItem: Record<string, typeof all> = {};
  all.forEach((c) => {
    (byItem[c.itemId] = byItem[c.itemId] || []).push(c);
  });

  const order = Object.keys(byItem).sort((a, b) => {
    const la = Math.max(...byItem[a].map((c) => +new Date(c.timestamp)));
    const lb = Math.max(...byItem[b].map((c) => +new Date(c.timestamp)));
    return lb - la;
  });

  return (
    <div className="anim-fade max-w-2xl">
      <div className="text-[13px] font-bold muted uppercase tracking-wider mb-3 flex items-center gap-2">
        <Icon name="FiMessageSquare" size={14} /> All comments ({all.length})
      </div>
      {order.map((itemId) => {
        const it = byId(items, itemId);
        return (
          <div key={itemId} className="mb-4">
            <div
              onClick={() => it && openItem(itemId)}
              className="flex items-center gap-1.5 mb-1.5 cursor-pointer hover:opacity-80"
            >
              {it ? <TypeChip t={it.type} /> : null}
              <span className="text-[12px] font-semibold txt truncate">
                {it ? esc(it.title) : "(deleted item)"}
              </span>
              <Icon name="FiChevronRight" size={13} className="muted" />
            </div>
            <CommentThreads
              comments={byItem[itemId]}
              user={user}
              onEdit={onEdit}
              onDelete={onDelete}
              onResolve={onResolve}
              onReply={onReply}
            />
          </div>
        );
      })}
    </div>
  );
}
