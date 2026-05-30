import { Icon } from "@/shared/ui/Icon";

export function Empty({ icon, title, sub }: { icon: string; title: string; sub: string }) {
  return (
    <div className="text-center muted py-14">
      <div className="flex justify-center mb-3 opacity-40">
        <Icon name={icon} size={42} />
      </div>
      <div className="font-semibold text-base txt">{title}</div>
      <div className="mt-1.5">{sub}</div>
    </div>
  );
}
