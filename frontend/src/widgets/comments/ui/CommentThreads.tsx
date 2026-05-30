import { useState } from "react";
import type { Comment } from "@/entities/comment";
import { Icon } from "@/shared/ui";
import { esc, fmtSheetTime, avatarColor } from "@/shared/lib/format";

type CommentCardProps = {
  c: Comment;
  user: string;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  onResolve?: (id: string, resolved: boolean) => void;
  isReply?: boolean;
};

export function CommentCard({ c, user, onEdit, onDelete, onResolve, isReply }: CommentCardProps) {
  const [editing, setEditing] = useState(false);
  const [val, setVal] = useState(c.text);
  const name = (c.user || "").split("@")[0];
  const mine = c.user === user;

  return (
    <div className={"group " + (isReply ? "" : "")}>
      <div className="flex items-start gap-2.5">
        <span
          className={
            "rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0 " +
            (isReply ? "w-6 h-6 text-[11px]" : "w-8 h-8 text-[13px]")
          }
          style={{ background: avatarColor(c.user) }}
        >
          {(name[0] || "?").toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-[13.5px] txt leading-tight">{esc(name)}</span>
            <span className="muted text-[11.5px]">{fmtSheetTime(c.timestamp)}</span>
            {c.editedAt && <span className="muted text-[11px] italic">· edited</span>}
            {c.resolved && !isReply && (
              <span
                className="text-[10px] uppercase font-bold px-1.5 rounded"
                style={{ background: "#16a34a22", color: "#16a34a" }}
              >
                resolved
              </span>
            )}
          </div>
          {editing ? (
            <div className="mt-1.5">
              <textarea
                className="inp"
                rows={2}
                value={val}
                onChange={(e) => setVal(e.target.value)}
              />
              <div className="flex gap-2 mt-1.5">
                <button
                  type="button"
                  className="btn btn-primary !py-1 !px-2.5 text-xs"
                  onClick={() => {
                    onEdit(c.id, val);
                    setEditing(false);
                  }}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="btn !py-1 !px-2.5 text-xs"
                  onClick={() => {
                    setVal(c.text);
                    setEditing(false);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="text-[13.5px] txt whitespace-pre-wrap mt-0.5">{esc(c.text)}</div>
          )}
          {!editing && (
            <div className="flex items-center gap-3 mt-1 text-[11.5px] muted opacity-0 group-hover:opacity-100 transition-opacity">
              {!isReply && onResolve && (
                <button
                  type="button"
                  className="hover:txt flex items-center gap-1"
                  onClick={() => onResolve(c.id, !c.resolved)}
                >
                  <Icon name={c.resolved ? "FiRotateCcw" : "FiCheck"} size={12} />
                  {c.resolved ? "Reopen" : "Resolve"}
                </button>
              )}
              {mine && (
                <button
                  type="button"
                  className="hover:txt flex items-center gap-1"
                  onClick={() => setEditing(true)}
                >
                  <Icon name="FiEdit2" size={12} />
                  Edit
                </button>
              )}
              {mine && (
                <button
                  type="button"
                  className="hover:text-[#e5484d] flex items-center gap-1"
                  onClick={() => onDelete(c.id)}
                >
                  <Icon name="FiTrash2" size={12} />
                  Delete
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

type CommentThreadProps = {
  c: Comment;
  replies: Comment[];
  user: string;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  onResolve: (id: string, resolved: boolean) => void;
  onReply: (itemId: string, parentId: string, text: string) => void;
};

export function CommentThread({
  c,
  replies,
  user,
  onEdit,
  onDelete,
  onResolve,
  onReply,
}: CommentThreadProps) {
  const [reply, setReply] = useState("");
  const [open, setOpen] = useState(false);

  return (
    <div
      className={"surface border bd rounded-xl p-3.5 mb-2.5 " + (c.resolved ? "opacity-60" : "")}
      style={{ boxShadow: "var(--shadow)" }}
    >
      <CommentCard
        c={c}
        user={user}
        onEdit={onEdit}
        onDelete={onDelete}
        onResolve={onResolve}
      />
      {replies.length > 0 && (
        <div className="mt-2.5 pl-4 ml-2 border-l-2 bd2 flex flex-col gap-2.5">
          {replies.map((r) => (
            <CommentCard
              key={r.id}
              c={r}
              user={user}
              onEdit={onEdit}
              onDelete={onDelete}
              isReply
            />
          ))}
        </div>
      )}
      {open ? (
        <div className="flex gap-2 mt-2.5 pl-4 ml-2">
          <input
            className="inp"
            placeholder="Reply…"
            value={reply}
            autoFocus
            onChange={(e) => setReply(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && reply.trim()) {
                onReply(c.itemId, c.id, reply.trim());
                setReply("");
                setOpen(false);
              }
            }}
          />
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              if (reply.trim()) {
                onReply(c.itemId, c.id, reply.trim());
                setReply("");
                setOpen(false);
              }
            }}
          >
            Send
          </button>
        </div>
      ) : (
        <button
          type="button"
          className="text-[12px] muted hover:txt mt-2 ml-[42px] flex items-center gap-1"
          onClick={() => setOpen(true)}
        >
          <Icon name="FiCornerUpLeft" size={12} /> Reply
        </button>
      )}
    </div>
  );
}

type CommentThreadsProps = {
  comments: Comment[];
  user: string;
  onEdit: (id: string, text: string) => void;
  onDelete: (id: string) => void;
  onResolve: (id: string, resolved: boolean) => void;
  onReply: (itemId: string, parentId: string, text: string) => void;
  header?: boolean;
};

export function CommentThreads({
  comments,
  user,
  onEdit,
  onDelete,
  onResolve,
  onReply,
  header,
}: CommentThreadsProps) {
  const tops = comments
    .filter((c) => !c.parentId)
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  const repliesOf = (id: string) =>
    comments
      .filter((c) => c.parentId === id)
      .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  if (!tops.length)
    return header ? <div className="muted text-sm">No comments yet</div> : null;

  return (
    <div>
      {tops.map((c) => (
        <CommentThread
          key={c.id}
          c={c}
          replies={repliesOf(c.id)}
          user={user}
          onEdit={onEdit}
          onDelete={onDelete}
          onResolve={onResolve}
          onReply={onReply}
        />
      ))}
    </div>
  );
}
