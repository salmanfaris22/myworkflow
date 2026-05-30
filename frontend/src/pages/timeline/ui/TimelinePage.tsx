import type { Item } from "@/entities/item";
import type { Sprint } from "@/entities/sprint";
import type { Release } from "@/entities/release";
import { Icon, TypeChip, Empty } from "@/shared/ui";
import { esc, fmtDate } from "@/shared/lib/format";
import { roots, computedProgress } from "@/shared/lib/items/tree";

type Props = {
  items: Item[];
  sprints: Sprint[];
  releases: Release[];
  onNewRelease: () => void;
};

export function TimelinePage({ items, sprints, releases, onNewRelease }: Props) {
  const projects = roots(items);

  if (!projects.length)
    return (
      <Empty icon="FiCalendar" title="No roadmap yet" sub="Add projects and releases to see the timeline." />
    );

  return (
    <div className="anim-fade">
      <div className="flex mb-4">
        <button type="button" className="btn btn-primary ml-auto text-xs" onClick={onNewRelease}>
          <Icon name="FiPlus" size={14} /> New release
        </button>
      </div>
      {projects.map((p) => {
        const rel = releases
          .filter((r) => r.projectId === p.id)
          .map((r) => ({ name: r.name, date: r.date, type: "release" as const }));
        const sps = sprints
          .filter((s) => s.projectId === p.id)
          .map((s) => ({
            name: s.name.split("—")[0].trim(),
            date: s.endDate,
            type: "sprint" as const,
          }));
        const marks = [...sps, ...rel].filter((m) => m.date);
        if (p.dueDate) marks.push({ name: "Target", date: p.dueDate, type: "release" as const });
        marks.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
        const times = marks.map((m) => new Date(m.date).getTime());
        const min = Math.min(...times);
        const max = Math.max(...times);
        const span = max - min || 1;

        return (
          <div key={p.id} className="mb-6">
            <h3 className="font-semibold mb-3 flex items-center gap-2.5 txt">
              <TypeChip t="project" /> {esc(p.title)}{" "}
              <span className="font-normal muted text-[13px]">
                · {computedProgress(items, p.id)}%
              </span>
            </h3>
            <div className="card p-[18px]">
              {marks.length ? (
                <div
                  className="relative h-0.5"
                  style={{ background: "var(--line2)", margin: "38px 0 10px" }}
                >
                  {marks.map((m, idx) => {
                    const left = Math.min(
                      98,
                      Math.max(2, ((new Date(m.date).getTime() - min) / span) * 100)
                    );
                    return (
                      <div
                        key={idx}
                        className="absolute -top-[7px] -translate-x-1/2 text-center"
                        style={{ left: left + "%" }}
                      >
                        <div
                          className="w-3.5 h-3.5 rounded-full mx-auto border-[3px]"
                          style={{
                            background: m.type === "release" ? "#7c4dff" : "#3b6ef6",
                            borderColor: "var(--panel)",
                            boxShadow:
                              "0 0 0 1px " + (m.type === "release" ? "#7c4dff" : "#3b6ef6"),
                          }}
                        />
                        <div className="text-[11px] font-semibold mt-1.5 whitespace-nowrap txt">
                          {esc(m.name)}
                        </div>
                        <div className="text-[10px] muted">{fmtDate(m.date)}</div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="muted">No milestones or releases</div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
