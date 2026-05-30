import type { ReactNode } from "react";

export function TableWrap({ head, children }: { head: string[]; children: ReactNode }) {
  return (
    <div className="card overflow-hidden">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            {head.map((h, i) => (
              <th
                key={i}
                className="text-left text-[11px] uppercase tracking-wide muted px-3.5 py-2.5 border-b bd surface2 font-bold"
              >
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <td className={"px-3.5 py-2.5 border-b bd text-[13px] txt " + className}>{children}</td>;
}
