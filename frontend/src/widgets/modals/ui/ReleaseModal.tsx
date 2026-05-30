import { useState } from "react";
import type { Item } from "@/entities/item";
import type { Release } from "@/entities/release";
import { Modal, Icon } from "@/shared/ui";

type Props = {
  projects: Item[];
  onClose: () => void;
  onCreate: (rel: Omit<Release, "id">) => void;
};

export function ReleaseModal({ projects, onClose, onCreate }: Props) {
  const [name, setName] = useState("");
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [pid, setPid] = useState(projects[0]?.id || "");
  const [notes, setNotes] = useState("");

  return (
    <Modal
      title={
        <span className="flex items-center gap-2">
          <Icon name="FiFlag" size={16} /> New release
        </span>
      }
      onClose={onClose}
    >
      <label className="block text-xs muted font-semibold mb-1.5">Name</label>
      <input
        className="inp"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. v1.2 GA"
      />
      <div className="grid grid-cols-2 gap-2 mt-3">
        <div>
          <label className="block text-xs muted font-semibold mb-1.5">Date</label>
          <input
            type="date"
            className="inp"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className="block text-xs muted font-semibold mb-1.5">Project</label>
          <select className="inp" value={pid} onChange={(e) => setPid(e.target.value)}>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        </div>
      </div>
      <label className="block text-xs muted font-semibold mt-3 mb-1.5">Notes</label>
      <input className="inp" value={notes} onChange={(e) => setNotes(e.target.value)} />
      <div className="flex gap-2 mt-5">
        <button
          type="button"
          className="btn btn-primary"
          disabled={!name.trim()}
          onClick={() => onCreate({ name: name.trim(), date, projectId: pid, notes })}
        >
          <Icon name="FiPlus" size={14} /> Create
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}
