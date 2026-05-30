import type { ReactNode } from "react";
import { Icon } from "@/shared/ui/Icon";

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4"
      style={{ background: "rgba(10,12,16,.45)" }}
      onClick={onClose}
    >
      <div
        className={"card anim-fade w-full " + (wide ? "max-w-2xl" : "max-w-md")}
        style={{ boxShadow: "var(--shadow-lg)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center px-5 py-4 border-b bd">
          <h3 className="font-semibold txt">{title}</h3>
          <button type="button" className="ml-auto muted hover:txt" onClick={onClose}>
            <Icon name="FiX" size={18} />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}
