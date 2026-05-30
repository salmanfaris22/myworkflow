import { PRIO_COLORS } from "@/shared/constants/priorities";

export function PrioChip({ p }: { p: string }) {
  const c = PRIO_COLORS[p as keyof typeof PRIO_COLORS] || "#8b95a5";
  return (
    <span
      className="inline-flex px-2.5 py-0.5 rounded-full text-[11.5px] font-semibold whitespace-nowrap"
      style={{ background: c + "1f", color: c }}
    >
      {p}
    </span>
  );
}
