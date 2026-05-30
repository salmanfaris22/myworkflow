import { useState } from "react";
import type { Item } from "@/entities/item";
import type { Sprint } from "@/entities/sprint";
import { Icon, TypeChip, StatusChip, ProgressBar as Bar } from "@/shared/ui";
import { esc, fmtDate } from "@/shared/lib/format";

type Props = {
  items: Item[];
  sprints: Sprint[];
  openItem: (id: string) => void;
  onNewSprint: () => void;
  onSaveSprint: (sprint: Sprint) => void | Promise<void>;
  onDeleteSprint: (id: string) => void | Promise<void>;
};

const STATES: { value: string; label: string }[] = [
  { value: "current", label: "Current" },
  { value: "upcoming", label: "Upcoming" },
  { value: "completed", label: "Completed" },
];

function SprintEditor({
  s,
  onSave,
  onCancel,
}: {
  s: Sprint;
  onSave: (sprint: Sprint) => void | Promise<void>;
  onCancel: () => void;
}) {
  const [draft, setDraft] = useState<Sprint>(s);
  const [saving, setSaving] = useState(false);

  const set = (patch: Partial<Sprint>) => setDraft((d) => ({ ...d, ...patch }));

  const submit = async () => {
    if (!draft.name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({ ...draft, name: draft.name.trim(), goal: draft.goal.trim() });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="card p-[18px] mb-3.5">
      <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">Name</label>
      <input
        className="inp mb-3"
        value={draft.name}
        autoFocus
        placeholder="Sprint name"
        onChange={(e) => set({ name: e.target.value })}
        onKeyDown={(e) => {
          if (e.key === "Enter") submit();
          if (e.key === "Escape") onCancel();
        }}
      />
      <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">Goal</label>
      <input
        className="inp mb-3"
        value={draft.goal}
        placeholder="Sprint goal (optional)"
        onChange={(e) => set({ goal: e.target.value })}
      />
      <div className="grid grid-cols-2 gap-3 mb-3">
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">Start</label>
          <input
            type="date"
            className="inp"
            value={draft.startDate || ""}
            onChange={(e) => set({ startDate: e.target.value })}
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">End</label>
          <input
            type="date"
            className="inp"
            value={draft.endDate || ""}
            onChange={(e) => set({ endDate: e.target.value })}
          />
        </div>
      </div>
      <label className="block text-[11px] font-semibold uppercase tracking-wide muted mb-1">State</label>
      <select
        className="inp mb-4"
        value={draft.state}
        onChange={(e) => set({ state: e.target.value })}
      >
        {STATES.map((st) => (
          <option key={st.value} value={st.value}>
            {st.label}
          </option>
        ))}
      </select>
      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-primary text-xs"
          onClick={submit}
          disabled={saving || !draft.name.trim()}
        >
          <Icon name="FiCheck" size={14} /> Save
        </button>
        <button type="button" className="btn text-xs" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
    </div>
  );
}

function SprintCard({
  s,
  items,
  openItem,
  onSave,
  onDelete,
}: {
  s: Sprint;
  items: Item[];
  openItem: (id: string) => void;
  onSave: (sprint: Sprint) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const list = items.filter((i) => i.sprintId === s.id);
  const done = list.filter((i) => i.status === "Done").length;
  const pct = list.length ? Math.round((done / list.length) * 100) : 0;

  if (editing) {
    return (
      <SprintEditor
        s={s}
        onSave={async (sprint) => {
          await onSave(sprint);
          setEditing(false);
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <div className="card p-[18px] mb-3.5 group">
      <div className="flex items-start gap-2 mb-1">
        <div className="font-bold txt flex-1 min-w-0 break-words">{esc(s.name)}</div>
        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex-shrink-0">
          <button
            type="button"
            className="btn !p-1.5 !border-0"
            title="Edit sprint"
            onClick={() => setEditing(true)}
          >
            <Icon name="FiEdit2" size={14} />
          </button>
          <button
            type="button"
            className="btn !p-1.5 !border-0 hover:text-[#e5484d]"
            title="Delete sprint"
            onClick={() => onDelete(s.id)}
          >
            <Icon name="FiTrash2" size={14} />
          </button>
        </div>
      </div>
      {s.goal && <div className="muted text-[12.5px] mb-2.5 break-words">{esc(s.goal)}</div>}
      <div className="text-xs muted mb-3 flex items-center gap-1.5">
        <Icon name="FiCalendar" size={12} /> {fmtDate(s.startDate)} → {fmtDate(s.endDate)}
      </div>
      <Bar p={pct} />
      <div className="my-2 text-[12.5px] muted">
        {done}/{list.length} done · {pct}%
      </div>
      {list.length ? (
        list.map((i) => (
          <div
            key={i.id}
            onClick={() => openItem(i.id)}
            className="flex items-center gap-2.5 px-3 py-2 border bd rounded-lg mb-1.5 surface2 cursor-pointer hoverrow"
          >
            <TypeChip t={i.type} />
            <span className="flex-1 font-semibold text-[13px] truncate txt">{esc(i.title)}</span>
            <StatusChip s={i.status} />
          </div>
        ))
      ) : (
        <div className="muted text-sm">No items in this sprint</div>
      )}
    </div>
  );
}

function Col({
  title,
  st,
  sprints,
  items,
  openItem,
  onSave,
  onDelete,
}: {
  title: React.ReactNode;
  st: string;
  sprints: Sprint[];
  items: Item[];
  openItem: (id: string) => void;
  onSave: (sprint: Sprint) => void | Promise<void>;
  onDelete: (id: string) => void | Promise<void>;
}) {
  const list = sprints.filter((s) => s.state === st);
  return (
    <div>
      <div className="text-[13px] font-bold muted uppercase tracking-wider mb-3 flex items-center gap-2">
        {title}
      </div>
      {list.length ? (
        list.map((s) => (
          <SprintCard
            key={s.id}
            s={s}
            items={items}
            openItem={openItem}
            onSave={onSave}
            onDelete={onDelete}
          />
        ))
      ) : (
        <div className="muted text-sm">None</div>
      )}
    </div>
  );
}

export function SprintPage({
  items,
  sprints,
  openItem,
  onNewSprint,
  onSaveSprint,
  onDeleteSprint,
}: Props) {
  return (
    <div className="anim-fade">
      <div className="flex mb-4">
        <button type="button" className="btn btn-primary ml-auto text-xs" onClick={onNewSprint}>
          <Icon name="FiPlus" size={14} /> New sprint
        </button>
      </div>
      <div
        className="grid gap-4"
        style={{ gridTemplateColumns: "repeat(auto-fit,minmax(280px,1fr))" }}
      >
        <Col
          title={
            <>
              <Icon name="FiPlay" size={13} /> Current
            </>
          }
          st="current"
          sprints={sprints}
          items={items}
          openItem={openItem}
          onSave={onSaveSprint}
          onDelete={onDeleteSprint}
        />
        <Col
          title={
            <>
              <Icon name="FiClock" size={13} /> Upcoming
            </>
          }
          st="upcoming"
          sprints={sprints}
          items={items}
          openItem={openItem}
          onSave={onSaveSprint}
          onDelete={onDeleteSprint}
        />
        <Col
          title={
            <>
              <Icon name="FiCheckCircle" size={13} /> Completed
            </>
          }
          st="completed"
          sprints={sprints}
          items={items}
          openItem={openItem}
          onSave={onSaveSprint}
          onDelete={onDeleteSprint}
        />
      </div>
    </div>
  );
}
