import { http } from "@/shared/lib/http/client";
import type { Item } from "@/entities/item";
import type { Sprint } from "@/entities/sprint";
import { childrenOf, computedProgress, roots } from "@/shared/lib/items/tree";
import { STATUS_COLORS } from "@/shared/constants/statuses";
import { PRIO_COLORS } from "@/shared/constants/priorities";
import { typeMeta } from "@/shared/lib/typeRegistry";

export async function exportJson(projectId?: string) {
  const url = projectId ? `/export?project=${projectId}` : "/export";
  const res = await http.get(url, { responseType: "blob" });
  const u = URL.createObjectURL(res.data);
  const a = document.createElement("a");
  a.href = u;
  a.download =
    (projectId ? "myflow-project" : "myflow-export") +
    "-" +
    new Date().toISOString().slice(0, 10) +
    ".json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(u);
}

export function exportCSV(items: Item[], sprints: Sprint[], releases: { id: string; name: string }[]) {
  const esc2 = (s: unknown) => '"' + String(s == null ? "" : s).replace(/"/g, '""') + '"';
  const head = [
    "ID",
    "Type",
    "Title",
    "Project",
    "ParentID",
    "Status",
    "Priority",
    "Assignee",
    "Progress",
    "Due",
    "Sprint",
    "Release",
    "Created",
    "Updated",
  ];
  const sprintName = (id: string) => sprints.find((x) => x.id === id)?.name || "";
  const relName = (id: string) => releases.find((x) => x.id === id)?.name || "";
  const projectNameOf = (itemId: string) => {
    let it = items.find((i) => i.id === itemId);
    while (it?.parentId) it = items.find((i) => i.id === it!.parentId);
    return it?.title || "";
  };
  const rows = items.map((i) =>
    [
      i.id,
      i.type,
      i.title,
      projectNameOf(i.id),
      i.parentId,
      i.status,
      i.priority,
      i.assignee,
      i.progress,
      i.dueDate,
      sprintName(i.sprintId),
      relName(i.releaseId),
      i.createdDate,
      i.updatedDate,
    ]
      .map(esc2)
      .join(",")
  );
  const csv = head.map(esc2).join(",") + "\n" + rows.join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8;" });
  const u = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = u;
  a.download = "myflow-" + new Date().toISOString().slice(0, 10) + ".csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(u);
}

export function printPDF(items: Item[], user: string, scopeProject?: string) {
  const rootList = scopeProject
    ? roots(items).filter((p) => p.id === scopeProject)
    : roots(items);
  const row = (it: Item, depth: number) => {
    const pr = computedProgress(items, it.id);
    const sc = STATUS_COLORS[it.status] || "#94a3b8";
    const pc = PRIO_COLORS[it.priority as keyof typeof PRIO_COLORS] || "#8b95a5";
    const tc = typeMeta(it.type).color;
    return `<tr>
      <td style="padding:6px 8px;border-bottom:1px solid #eee">${"&nbsp;".repeat(depth * 4)}<span style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${tc};margin-right:6px"></span><b>${it.title.replace(/</g, "&lt;")}</b></td>
      <td style="padding:6px 8px;border-bottom:1px solid #eee"><span style="background:${tc}22;color:${tc};padding:1px 6px;border-radius:4px;font-size:10px;text-transform:uppercase">${it.type.replace(/_/g, " ")}</span></td>
      <td style="padding:6px 8px;border-bottom:1px solid #eee"><span style="background:${pc}22;color:${pc};padding:1px 8px;border-radius:10px;font-size:11px">${it.priority}</span></td>
      <td style="padding:6px 8px;border-bottom:1px solid #eee"><span style="background:${sc}22;color:${sc};padding:1px 8px;border-radius:10px;font-size:11px">●&nbsp;${it.status}</span></td>
      <td style="padding:6px 8px;border-bottom:1px solid #eee;color:#555">${(it.assignee || "—").split("@")[0]}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #eee;color:#555">${it.dueDate || "—"}</td>
      <td style="padding:6px 8px;border-bottom:1px solid #eee;text-align:right">${pr}%</td></tr>`;
  };
  const walk = (it: Item, depth: number) =>
    row(it, depth) + childrenOf(items, it.id).map((k) => walk(k, depth + 1)).join("");
  const body = rootList
    .map(
      (p) =>
        `<h2 style="margin:24px 0 6px;font-size:16px">${p.title.replace(/</g, "&lt;")} — ${computedProgress(items, p.id)}%</h2>
    <table style="width:100%;border-collapse:collapse;font-size:12px"><thead><tr style="text-align:left;color:#888;font-size:10px;text-transform:uppercase">
    <th style="padding:6px 8px">Item</th><th style="padding:6px 8px">Type</th><th style="padding:6px 8px">Priority</th><th style="padding:6px 8px">Status</th><th style="padding:6px 8px">Assignee</th><th style="padding:6px 8px">Due</th><th style="padding:6px 8px;text-align:right">Progress</th></tr></thead>
    <tbody>${walk(p, 0)}</tbody></table>`
    )
    .join("");
  const html = `<html><head><title>myFlow report</title></head><body style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#1f2329;max-width:1000px;margin:0 auto;padding:30px">
    <div style="display:flex;align-items:center;gap:10px"><div style="width:34px;height:34px;border-radius:8px;background:linear-gradient(135deg,#3b6ef6,#7c4dff)"></div><h1 style="font-size:22px;margin:0">myFlow — Project Report</h1></div>
    <p style="color:#888;font-size:12px">Generated ${new Date().toLocaleString()} by ${user} · ${rootList.length} project(s)</p>${body}
    <script>window.onload=()=>{window.print()}<\/script></body></html>`;
  const w = window.open("", "_blank");
  if (w) {
    w.document.write(html);
    w.document.close();
  }
}
