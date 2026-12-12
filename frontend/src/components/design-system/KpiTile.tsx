import type { CSSProperties, ReactNode } from "react";

export type KpiAccent = "emerald" | "gold" | "cyan" | "teal" | "amber" | "rose" | "navy";

const ACCENT_MAP: Record<KpiAccent, string> = {
  emerald: "var(--lt-emerald-500)",
  teal: "var(--lt-teal-500)",
  gold: "var(--lt-gold-400)",
  cyan: "var(--lt-cyan-400)",
  amber: "var(--lt-amber-500)",
  rose: "var(--lt-rose-500)",
  navy: "var(--lt-navy-850)",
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
  accent = "emerald",
}: KpiTileProps) {
  const style = {
    "--lt-kpi-accent": ACCENT_MAP[accent],
  } as CSSProperties;

  return (
    <div className="lt-kpi-tile" style={style}>
      <div className="lt-kpi-label">
        <span className="inline-flex items-center gap-1.5 min-w-0">
          {icon ? <span className="text-slate-500 shrink-0">{icon}</span> : null}
          <span className="truncate">{label}</span>
        </span>
        {badge}
      </div>
      <div className="lt-kpi-value lt-tabular">{value}</div>
      {meta ? <div className="lt-kpi-meta truncate">{meta}</div> : null}
    </div>
  );
}
