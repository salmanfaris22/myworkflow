export function ProgressBar({ p }: { p: number }) {
  return (
    <div className="h-2 rounded-md overflow-hidden" style={{ background: "var(--line)" }}>
      <div
        className="h-full rounded-md transition-all duration-500"
        style={{
          width: (p || 0) + "%",
          background: "linear-gradient(90deg,#3b6ef6,#7c4dff)",
        }}
      />
    </div>
  );
}
