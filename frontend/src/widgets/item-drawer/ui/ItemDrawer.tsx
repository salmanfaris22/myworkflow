import { useEffect, useState, type ReactNode } from "react";
import type { Item } from "@/entities/item";
import type { Sprint } from "@/entities/sprint";
import type { Release } from "@/entities/release";
import type { User } from "@/entities/user";
import type { WorkspaceState } from "@/entities/workspace";
import { CommentThreads } from "@/widgets/comments/ui/CommentThreads";
import {
  fetchAttachments,
  uploadAttachment,
  type Attachment,
} from "@/features/attachment/api/attachments";
import { AttachmentCard } from "@/features/attachment/ui/AttachmentCard";
import { AttachmentDropzone } from "@/features/attachment/ui/AttachmentDropzone";
import { parseApiError } from "@/shared/errors/apiError";
import { STATUSES, PRIORITIES, CHILD_TYPE } from "@/shared/constants";
import { Icon, TypeChip, StatusChip } from "@/shared/ui";
import { esc, fmtDate, relTime } from "@/shared/lib/format";
import { allTypeNames } from "@/shared/lib/typeRegistry";
import { childrenOf, byId, computedProgress } from "@/shared/lib/items/tree";

type Props = {
  id: string;
  items: Item[];
  sprints: Sprint[];
  releases: Release[];
  users: User[];
  state: WorkspaceState;
  user: string;
  onClose: () => void;
  onSave: (draft: Item) => void;
  onDelete: (draft: Item) => void;
  onAddSub: (parentId: string, type: string, title: string) => void;
  onAddRelated: (id: string, relatedId: string) => void;
  onComment: (itemId: string, text: string) => void;
  onEditComment: (id: string, text: string) => void;
  onDeleteComment: (id: string) => void;
  onResolveComment: (id: string, resolved: boolean) => void;
  onReply: (itemId: string, parentId: string, text: string) => void;
  openItem: (id: string) => void;
};

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid items-center gap-2.5 py-1.5" style={{ gridTemplateColumns: "120px 1fr" }}>
      <label className="text-[12.5px] muted font-semibold">{label}</label>
      {children}
    </div>
  );
}

export function ItemDrawer({
  id,
  items,
  sprints,
  releases,
  users,
  state,
  user,
  onClose,
  onSave,
  onDelete,
  onAddSub,
  onAddRelated,
  onComment,
  onEditComment,
  onDeleteComment,
  onResolveComment,
  onReply,
  openItem,
}: Props) {
  const original = byId(items, id);
  const [draft, setDraft] = useState<Item | null>(null);
  const [newSub, setNewSub] = useState("");
  const [relSel, setRelSel] = useState("");
  const [comment, setComment] = useState("");
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [attErr, setAttErr] = useState("");

  useEffect(() => {
    if (original) setDraft(JSON.parse(JSON.stringify(original)) as Item);
  }, [id, original]);

  useEffect(() => {
    if (!id) return;
    fetchAttachments(id)
      .then(setAttachments)
      .catch(() => setAttachments([]));
  }, [id]);

  const onUpload = async (file: File | null) => {
    if (!file) return;
    setAttErr("");
    setUploading(true);
    try {
      const att = await uploadAttachment(id, file);
      setAttachments((prev) => [att, ...prev]);
    } catch (e) {
      setAttErr(parseApiError(e));
    } finally {
      setUploading(false);
    }
  };

  if (!draft) return null;

  const kids = childrenOf(items, id);
  const related = (draft.relatedIds || [])
    .map((r) => byId(items, r))
    .filter((x): x is Item => !!x);
  const relQuery = relSel.trim().toLowerCase();
  const relCandidates = relQuery
    ? items
        .filter(
          (x) =>
            x.id !== id &&
            !(draft.relatedIds || []).includes(x.id) &&
            (x.title.toLowerCase().includes(relQuery) || x.type.toLowerCase().includes(relQuery))
        )
        .slice(0, 20)
    : [];
  const childType = CHILD_TYPE[draft.type] || "task";
  const comments = (state.comments || [])
    .filter((c) => c.itemId === id)
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  const allTypes = allTypeNames(state.types || []);

  const set = (k: keyof Item, v: unknown) => setDraft((d) => (d ? { ...d, [k]: v } : d));

  const bc = (() => {
    const p: string[] = [];
    let cur = byId(items, draft.parentId);
    while (cur) {
      p.unshift(cur.title);
      cur = byId(items, cur.parentId);
    }
    return p.join(" / ");
  })();

  return (
    <>
      <div
        className="fixed inset-0 z-40"
        style={{ background: "rgba(10,12,16,.4)" }}
        onClick={onClose}
      />
      <div
        className="drawer-anim fixed top-0 right-0 h-full w-[580px] max-w-[94vw] surface z-50 flex flex-col"
        style={{ boxShadow: "var(--shadow-lg)" }}
      >
        <div className="px-[22px] py-[16px] border-b bd flex items-center gap-2.5">
          <TypeChip t={draft.type} />
          <span className="text-xs muted truncate">{bc}</span>
          <button type="button" onClick={onClose} className="ml-auto muted hover:txt flex items-center">
            <Icon name="FiX" size={20} />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-[22px]">
          <input
            className="text-[22px] font-bold w-full border-0 outline-none py-1 mb-3.5 bg-transparent txt"
            value={draft.title}
            onChange={(e) => set("title", e.target.value)}
          />
          <Field label="Type">
            <select className="inp" value={draft.type} onChange={(e) => set("type", e.target.value)}>
              {allTypes.map((t) => (
                <option key={t} value={t}>
                  {t.replace(/_/g, " ")}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Status">
            <select
              className="inp"
              value={draft.status}
              onChange={(e) => set("status", e.target.value)}
            >
              {STATUSES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </Field>
          <Field label="Priority">
            <select
              className="inp"
              value={draft.priority}
              onChange={(e) => set("priority", e.target.value)}
            >
              {PRIORITIES.map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </Field>
          <Field label="Assignee">
            <select
              className="inp"
              value={draft.assignee || ""}
              onChange={(e) => set("assignee", e.target.value)}
            >
              <option value="">— unassigned —</option>
              {(users || []).map((u) => (
                <option key={u.email} value={u.email}>
                  {u.name || u.email}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Due date">
            <input
              type="date"
              className="inp"
              value={draft.dueDate || ""}
              onChange={(e) => set("dueDate", e.target.value)}
            />
          </Field>
          <Field label={"Progress · " + (draft.progress || 0) + "%"}>
            <input
              type="range"
              min={0}
              max={100}
              value={draft.progress || 0}
              onChange={(e) => set("progress", parseInt(e.target.value, 10))}
              className="w-full"
            />
          </Field>
          <Field label="Sprint">
            <select
              className="inp"
              value={draft.sprintId || ""}
              onChange={(e) => set("sprintId", e.target.value)}
            >
              <option value="">— none —</option>
              {sprints.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Release">
            <select
              className="inp"
              value={draft.releaseId || ""}
              onChange={(e) => set("releaseId", e.target.value)}
            >
              <option value="">— none —</option>
              {releases.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Description">
            <textarea
              rows={3}
              className="inp"
              value={draft.description || ""}
              onChange={(e) => set("description", e.target.value)}
              placeholder="Add details…"
            />
          </Field>
          <div className="text-xs muted mt-2">
            Created {fmtDate(draft.createdDate)} · Updated {relTime(draft.updatedDate)} · Computed{" "}
            {computedProgress(items, id)}%
          </div>

          <div className="mt-6">
            <h4 className="font-semibold mb-2.5 flex items-center gap-2 text-[13px] txt">
              <Icon name="FiCornerDownRight" size={14} /> Sub-items{" "}
              <span className="muted font-normal">({kids.length})</span>
            </h4>
            {kids.length ? (
              kids.map((k) => (
                <div
                  key={k.id}
                  onClick={() => openItem(k.id)}
                  className="flex items-center gap-2.5 px-3 py-2 border bd rounded-lg mb-1.5 surface2 cursor-pointer hoverrow"
                >
                  <TypeChip t={k.type} />
                  <span className="flex-1 font-semibold text-[13px] truncate txt">
                    {esc(k.title)}
                  </span>
                  <StatusChip s={k.status} />
                  <span className="w-9 text-right text-xs muted">
                    {computedProgress(items, k.id)}%
                  </span>
                </div>
              ))
            ) : (
              <div className="muted text-sm">No sub-items yet</div>
            )}
            <div className="flex gap-2 mt-2">
              <input
                className="inp"
                placeholder={"New " + childType + " title…"}
                value={newSub}
                onChange={(e) => setNewSub(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newSub.trim()) {
                    onAddSub(id, childType, newSub.trim());
                    setNewSub("");
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-primary whitespace-nowrap"
                onClick={() => {
                  if (newSub.trim()) {
                    onAddSub(id, childType, newSub.trim());
                    setNewSub("");
                  }
                }}
              >
                <Icon name="FiPlus" size={14} /> Add
              </button>
            </div>
          </div>

          <div className="mt-6">
            <h4 className="font-semibold mb-2.5 text-[13px] flex items-center gap-2 txt">
              <Icon name="FiLink" size={14} /> Related items
            </h4>
            {related.length ? (
              related.map((r) => (
                <div
                  key={r.id}
                  onClick={() => openItem(r.id)}
                  className="flex items-center gap-2.5 px-3 py-2 border bd rounded-lg mb-1.5 surface2 cursor-pointer hoverrow"
                >
                  <TypeChip t={r.type} />
                  <span className="flex-1 font-semibold text-[13px] truncate txt">
                    {esc(r.title)}
                  </span>
                  <StatusChip s={r.status} />
                </div>
              ))
            ) : (
              <div className="muted text-sm">No related items</div>
            )}
            <div className="relative mt-2">
              <span className="absolute left-2.5 top-1/2 -translate-y-1/2 muted">
                <Icon name="FiSearch" size={14} />
              </span>
              <input
                className="inp !pl-8"
                placeholder="Search items to link…"
                value={relSel}
                onChange={(e) => setRelSel(e.target.value)}
              />
              {relSel.trim() && (
                <div className="menu left-0 right-0 mt-1 max-h-60 overflow-y-auto !min-w-0">
                  {relCandidates.length ? (
                    relCandidates.map((x) => (
                      <div
                        key={x.id}
                        className="menu-item"
                        onClick={() => {
                          onAddRelated(id, x.id);
                          setRelSel("");
                        }}
                      >
                        <TypeChip t={x.type} />
                        <span className="flex-1 truncate txt">{esc(x.title)}</span>
                        <Icon name="FiPlus" size={14} className="muted" />
                      </div>
                    ))
                  ) : (
                    <div className="px-3 py-2 text-[13px] muted">No matching items</div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="mt-6">
            <h4 className="font-semibold mb-2.5 text-[13px] flex items-center gap-2 txt">
              <Icon name="FiPaperclip" size={14} /> Attachments{" "}
              <span className="muted font-normal">({attachments.length})</span>
            </h4>
            {attachments.length ? (
              attachments.map((a) => (
                <AttachmentCard
                  key={a.id}
                  att={a}
                  onDeleted={(attId) => setAttachments((prev) => prev.filter((x) => x.id !== attId))}
                />
              ))
            ) : null}
            <AttachmentDropzone onFile={(f) => onUpload(f)} uploading={uploading} error={attErr} />
          </div>

          <div className="mt-6">
            <h4 className="font-semibold mb-2.5 text-[13px] flex items-center gap-2 txt">
              <Icon name="FiMessageSquare" size={14} /> Comments{" "}
              <span className="muted font-normal">({comments.length})</span>
            </h4>
            <CommentThreads
              comments={comments}
              user={user}
              onEdit={onEditComment}
              onDelete={onDeleteComment}
              onResolve={onResolveComment}
              onReply={onReply}
              header
            />
            <div className="flex gap-2 mt-2.5">
              <input
                className="inp"
                placeholder="Write a comment…"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && comment.trim()) {
                    onComment(id, comment.trim());
                    setComment("");
                  }
                }}
              />
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  if (comment.trim()) {
                    onComment(id, comment.trim());
                    setComment("");
                  }
                }}
              >
                Send
              </button>
            </div>
          </div>
        </div>
        <div className="px-[22px] py-3.5 border-t bd flex gap-2.5 items-center">
          <button type="button" onClick={() => onSave(draft)} className="btn btn-primary">
            Save changes
          </button>
          <button type="button" onClick={onClose} className="btn">
            Cancel
          </button>
          <span className="flex-1" />
          <button type="button" onClick={() => onDelete(draft)} className="btn btn-danger">
            <Icon name="FiTrash2" size={14} /> Delete
          </button>
        </div>
      </div>
    </>
  );
}
