import { STATUS_COLORS } from "@/shared/constants/statuses";

export function StatusChip({ s }: { s: string }) {
  const c = STATUS_COLORS[s] || "#94a3b8";
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap"
      style={{ background: c + "22", color: c }}
    >
      <span className="w-2 h-2 rounded-full" style={{ background: c }} />
      {s}
    </span>
  );
}
