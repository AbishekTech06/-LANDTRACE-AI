import type { CSSProperties, ReactNode } from "react";

export type KpiAccent =
  | "blue"
  | "emerald"
  | "gold"
  | "cyan"
  | "teal"
  | "violet"
  | "amber"
  | "rose"
  | "navy";

const ACCENT_MAP: Record<KpiAccent, string> = {
  blue: "linear-gradient(90deg, #2563eb, #06b6d4)",
  emerald: "linear-gradient(90deg, #059669, #10b981)",
  teal: "linear-gradient(90deg, #0d9488, #06b6d4)",
  cyan: "linear-gradient(90deg, #0891b2, #38bdf8)",
  violet: "linear-gradient(90deg, #7c3aed, #6366f1)",
  gold: "linear-gradient(90deg, #d97706, #eab308)",
  amber: "linear-gradient(90deg, #f59e0b, #fbbf24)",
  rose: "linear-gradient(90deg, #e11d48, #f43f5e)",
  navy: "linear-gradient(90deg, #2563eb, #7c3aed)",
};

const ICON_BG_MAP: Record<KpiAccent, string> = {
  blue: "bg-blue-50 text-blue-600 border-blue-200/80",
  emerald: "bg-emerald-50 text-emerald-600 border-emerald-200/80",
  teal: "bg-teal-50 text-teal-600 border-teal-200/80",
  cyan: "bg-cyan-50 text-cyan-700 border-cyan-200/80",
  violet: "bg-violet-50 text-violet-600 border-violet-200/80",
  gold: "bg-amber-50 text-amber-700 border-amber-200/80",
  amber: "bg-amber-50 text-amber-600 border-amber-200/80",
  rose: "bg-rose-50 text-rose-600 border-rose-200/80",
  navy: "bg-indigo-50 text-indigo-600 border-indigo-200/80",
};

export interface KpiTileProps {
  label: string;
  value: string | number;
  meta?: string;
  badge?: ReactNode;
  icon?: ReactNode;
  accent?: KpiAccent;
}

export function KpiTile({
  label,
  value,
  meta,
  badge,
  icon,
  accent = "blue",
}: KpiTileProps) {
  const style = {
    "--lt-kpi-accent": ACCENT_MAP[accent],
  } as CSSProperties;

  return (
    <div className="lt-kpi-tile" style={style}>
      <div className="lt-kpi-label">
        <span className="inline-flex items-center gap-2 min-w-0">
          {icon ? (
            <span
              className={`w-7 h-7 rounded-lg border grid place-items-center shrink-0 ${ICON_BG_MAP[accent]}`}
            >
              {icon}
            </span>
          ) : null}
          <span className="truncate">{label}</span>
        </span>
        {badge}
      </div>
      <div className="lt-kpi-value lt-tabular">{value}</div>
      {meta ? <div className="lt-kpi-meta truncate">{meta}</div> : null}
    </div>
  );
}
