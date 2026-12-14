import type { ReactNode } from "react";

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "emphasis" }) {
  const toneClass =
    tone === "emphasis"
      ? "border-purple-300/50 bg-surface2 text-ink"
      : "border-line bg-surface text-haze";
  return (
    <span className={`inline-flex items-center rounded-control border px-2.5 py-1 text-xs font-medium ${toneClass}`}>
      {children}
    </span>
  );
}
