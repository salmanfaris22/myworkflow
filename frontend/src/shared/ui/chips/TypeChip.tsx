import { Icon } from "@/shared/ui/Icon";
import { typeMeta } from "@/shared/lib/typeRegistry";

export function TypeChip({ t }: { t: string }) {
  const m = typeMeta(t);
  return (
    <span
      className="inline-flex items-center gap-1 uppercase tracking-wide px-1.5 py-0.5 rounded text-[10px] font-bold whitespace-nowrap"
      style={{ background: m.color + "22", color: m.color }}
    >
      <Icon name={m.icon} size={10} />
      {(t || "").replace(/_/g, " ")}
    </span>
  );
}
