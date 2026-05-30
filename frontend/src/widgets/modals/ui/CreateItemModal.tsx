import { useState } from "react";
import { Modal, Icon } from "@/shared/ui";
import { typeMeta } from "@/shared/lib/typeRegistry";

type Props = {
  type: string;
  onClose: () => void;
  onCreate: (type: string, name: string, modules: string[]) => void;
};

export function CreateItemModal({ type, onClose, onCreate }: Props) {
  const [name, setName] = useState("");
  const [modules, setModules] = useState("");
  const m = typeMeta(type);

  const submit = () => {
    const mods =
      type === "project"
        ? modules
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean)
        : [];
    onCreate(type, name.trim(), mods);
  };

  return (
    <Modal
      title={
        <span className="flex items-center gap-2">
          <Icon name={m.icon} size={16} style={{ color: m.color }} /> New{" "}
          {type.replace(/_/g, " ")}
        </span>
      }
      onClose={onClose}
    >
      <label className="block text-xs muted font-semibold mb-1.5">
        {type === "project" ? "Project name" : "Title"}
      </label>
      <input
        className="inp"
        autoFocus
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder={"e.g. " + (type === "project" ? "Billing Platform" : type)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && type !== "project") submit();
        }}
      />
      {type === "project" && (
        <div className="mt-3">
          <label className="block text-xs muted font-semibold mb-1.5">
            Modules (optional · one per line)
          </label>
          <textarea
            className="inp"
            rows={4}
            value={modules}
            onChange={(e) => setModules(e.target.value)}
            placeholder={"Inventory\nAccounting\nReporting"}
          />
        </div>
      )}
      <div className="flex gap-2 mt-5">
        <button type="button" className="btn btn-primary" onClick={submit}>
          <Icon name="FiPlus" size={14} /> Create
        </button>
        <button type="button" className="btn" onClick={onClose}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}
