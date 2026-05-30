import { useEffect, useMemo, useState } from "react";
import type { Note } from "@/entities/note";
import { fetchNotes, createNote, updateNote, deleteNote } from "@/features/note/api/notes";
import { Icon, Modal, Empty } from "@/shared/ui";
import { esc } from "@/shared/lib/format";

type SectionDef = { id: string; label: string; icon: string; desc: string; secret?: boolean };

const SECTIONS: SectionDef[] = [
  { id: "today", label: "Today", icon: "FiSun", desc: "What to do today" },
  { id: "goals", label: "Goals", icon: "FiTarget", desc: "Personal goals" },
  { id: "review", label: "Review", icon: "FiRefreshCw", desc: "Reflections & reviews" },
  { id: "notes", label: "Notes", icon: "FiFileText", desc: "Free-form notes" },
  { id: "vault", label: "Vault", icon: "FiLock", desc: "API keys, env, DB URLs — kept hidden", secret: true },
];

function sectionDef(id: string) {
  return SECTIONS.find((s) => s.id === id) ?? SECTIONS[3];
}

function toLocalInput(rfc: string) {
  if (!rfc) return "";
  const d = new Date(rfc);
  if (isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fromLocalInput(v: string) {
  if (!v) return "";
  const d = new Date(v);
  return isNaN(d.getTime()) ? "" : d.toISOString();
}

function fmtRemind(rfc: string) {
  const d = new Date(rfc);
  if (isNaN(d.getTime())) return rfc;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

type Draft = Pick<Note, "section" | "title" | "body" | "pinned" | "secret" | "remindAt">;

function blankDraft(section: string): Draft {
  return {
    section,
    title: "",
    body: "",
    pinned: false,
    secret: !!sectionDef(section).secret,
    remindAt: "",
  };
}

function NoteEditor({
  initial,
  isNew,
  onSave,
  onClose,
}: {
  initial: Note | Draft;
  isNew: boolean;
  onSave: (d: Draft) => Promise<void>;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Draft>({
    section: initial.section,
    title: initial.title,
    body: initial.body,
    pinned: initial.pinned,
    secret: initial.secret,
    remindAt: initial.remindAt,
  });
  const [saving, setSaving] = useState(false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const submit = async () => {
    if (saving || (!draft.title.trim() && !draft.body.trim())) return;
    setSaving(true);
    try {
      await onSave({ ...draft, title: draft.title.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title={isNew ? "New note" : "Edit note"} onClose={onClose} wide>
      <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">Section</label>
      <select
        className="inp mb-3"
        value={draft.section}
        onChange={(e) => {
          const sec = e.target.value;
          set({ section: sec, secret: draft.secret || !!sectionDef(sec).secret });
        }}
      >
        {SECTIONS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>

      <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">Title</label>
      <input
        className="inp mb-3"
        value={draft.title}
        autoFocus
        placeholder="Title"
        onChange={(e) => set({ title: e.target.value })}
      />

      <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">Details</label>
      <textarea
        className="inp mb-3"
        rows={6}
        value={draft.body}
        placeholder={
          draft.section === "vault"
            ? "API_KEY=...\nDATABASE_URL=...\ncodebase/path or notes"
            : "Write your note…"
        }
        onChange={(e) => set({ body: e.target.value })}
      />

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">
            Reminder
          </label>
          <input
            type="datetime-local"
            className="inp"
            value={toLocalInput(draft.remindAt)}
            onChange={(e) => set({ remindAt: fromLocalInput(e.target.value) })}
          />
        </div>
        <div className="flex flex-col justify-end gap-2 pb-1">
          <label className="flex items-center gap-2 text-[13px] txt cursor-pointer">
            <input
              type="checkbox"
              checked={draft.pinned}
              onChange={(e) => set({ pinned: e.target.checked })}
            />
            <Icon name="FiBookmark" size={14} /> Pin to top
          </label>
          <label className="flex items-center gap-2 text-[13px] txt cursor-pointer">
            <input
              type="checkbox"
              checked={draft.secret}
              onChange={(e) => set({ secret: e.target.checked })}
            />
            <Icon name="FiLock" size={14} /> Hide contents (secret)
          </label>
        </div>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-primary text-xs"
          onClick={submit}
          disabled={saving || (!draft.title.trim() && !draft.body.trim())}
        >
          <Icon name="FiCheck" size={14} /> Save
        </button>
        <button type="button" className="btn text-xs" onClick={onClose} disabled={saving}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}

function NoteCard({
  note,
  onEdit,
  onTogglePin,
  onDelete,
}: {
  note: Note;
  onEdit: () => void;
  onTogglePin: () => void;
  onDelete: () => void;
}) {
  const [revealed, setRevealed] = useState(false);
  const due = note.remindAt && new Date(note.remindAt).getTime() < Date.now();
  const masked = note.secret && !revealed;

  return (
    <div className="card p-4 group">
      <div className="flex items-start gap-2 mb-1">
        {note.pinned && <Icon name="FiBookmark" size={13} style={{ color: "var(--accent)" }} />}
        <div className="font-semibold txt flex-1 min-w-0 break-words">
          {esc(note.title) || <span className="muted">Untitled</span>}
        </div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex-shrink-0">
          {note.secret && (
            <button
              type="button"
              className="btn !p-1.5 !border-0"
              title={revealed ? "Hide" : "Reveal"}
              onClick={() => setRevealed((v) => !v)}
            >
              <Icon name={revealed ? "FiEyeOff" : "FiEye"} size={14} />
            </button>
          )}
          <button
            type="button"
            className="btn !p-1.5 !border-0"
            title={note.pinned ? "Unpin" : "Pin"}
            onClick={onTogglePin}
          >
            <Icon name="FiBookmark" size={14} />
          </button>
          <button type="button" className="btn !p-1.5 !border-0" title="Edit" onClick={onEdit}>
            <Icon name="FiEdit2" size={14} />
          </button>
          <button
            type="button"
            className="btn !p-1.5 !border-0 hover:text-[#e5484d]"
            title="Delete"
            onClick={onDelete}
          >
            <Icon name="FiTrash2" size={14} />
          </button>
        </div>
      </div>

      {note.body &&
        (masked ? (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="text-[13px] muted flex items-center gap-1.5 mt-1 hover:txt"
          >
            <Icon name="FiLock" size={13} /> •••••••• — click to reveal
          </button>
        ) : (
          <div className="text-[13px] txt mt-1 whitespace-pre-wrap break-words opacity-90">
            {note.body}
          </div>
        ))}

      {note.remindAt && (
        <div
          className="text-[11px] mt-2 inline-flex items-center gap-1 px-2 py-1 rounded-md"
          style={
            due
              ? { background: "#e5484d1f", color: "#e5484d" }
              : { background: "var(--accent-soft)", color: "var(--accent)" }
          }
        >
          <Icon name={due ? "FiBell" : "FiClock"} size={12} />
          {due ? "Due " : "Reminder "} {fmtRemind(note.remindAt)}
        </div>
      )}
    </div>
  );
}

export function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [loading, setLoading] = useState(true);
  const [active, setActive] = useState<string>("today");
  const [editing, setEditing] = useState<Note | null>(null);
  const [creating, setCreating] = useState(false);

  const load = async () => {
    try {
      setNotes(await fetchNotes());
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    notes.forEach((n) => (c[n.section] = (c[n.section] || 0) + 1));
    return c;
  }, [notes]);

  const visible = notes.filter((n) => n.section === active);
  const def = sectionDef(active);

  const saveNew = async (d: Draft) => {
    await createNote(d);
    setCreating(false);
    await load();
  };

  const saveEdit = async (d: Draft) => {
    if (!editing) return;
    await updateNote(editing.id, { ...editing, ...d });
    setEditing(null);
    await load();
  };

  const togglePin = async (n: Note) => {
    await updateNote(n.id, { ...n, pinned: !n.pinned });
    await load();
  };

  const remove = async (n: Note) => {
    if (!confirm("Delete this note?")) return;
    await deleteNote(n.id);
    await load();
  };

  return (
    <div className="anim-fade">
      <div className="flex flex-wrap items-center gap-2 mb-4">
        {SECTIONS.map((s) => {
          const on = active === s.id;
          return (
            <button
              key={s.id}
              type="button"
              onClick={() => setActive(s.id)}
              className={"btn text-xs " + (on ? "btn-primary" : "")}
              title={s.desc}
            >
              <Icon name={s.icon} size={14} /> {s.label}
              {counts[s.id] ? (
                <span
                  className="ml-1 text-[10px] px-1.5 rounded-full"
                  style={
                    on
                      ? { background: "rgba(255,255,255,.25)" }
                      : { background: "var(--line)" }
                  }
                >
                  {counts[s.id]}
                </span>
              ) : null}
            </button>
          );
        })}
        <button
          type="button"
          className="btn btn-primary text-xs ml-auto"
          onClick={() => setCreating(true)}
        >
          <Icon name="FiPlus" size={14} /> New note
        </button>
      </div>

      <div className="muted text-xs mb-3 flex items-center gap-1.5">
        <Icon name={def.icon} size={13} /> {def.desc}
      </div>

      {loading ? (
        <div className="muted text-sm">Loading…</div>
      ) : visible.length === 0 ? (
        <Empty
          icon={def.icon}
          title={`No ${def.label.toLowerCase()} yet`}
          sub={`Add your first note with “New note”.`}
        />
      ) : (
        <div
          className="grid gap-3.5"
          style={{ gridTemplateColumns: "repeat(auto-fill,minmax(280px,1fr))" }}
        >
          {visible.map((n) => (
            <NoteCard
              key={n.id}
              note={n}
              onEdit={() => setEditing(n)}
              onTogglePin={() => togglePin(n)}
              onDelete={() => remove(n)}
            />
          ))}
        </div>
      )}

      {creating && (
        <NoteEditor
          initial={blankDraft(active)}
          isNew
          onSave={saveNew}
          onClose={() => setCreating(false)}
        />
      )}
      {editing && (
        <NoteEditor
          initial={editing}
          isNew={false}
          onSave={saveEdit}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
