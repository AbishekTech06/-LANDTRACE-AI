import type { CSSProperties, ReactNode } from "react";

export type KpiAccent = "emerald" | "gold" | "cyan" | "amber" | "rose";

const ACCENT_MAP: Record<KpiAccent, string> = {
  emerald: "var(--lt-emerald-500)",
  gold: "var(--lt-gold-400)",
  cyan: "var(--lt-cyan-400)",
  amber: "var(--lt-amber-500)",
  rose: "var(--lt-rose-500)",
};

export interface KpiTileProps {
  label: string;
  value: string | number;
  meta?: string;
  badge?: ReactNode;
  accent?: KpiAccent;
}

export function KpiTile({
  label,
  value,
  meta,
  badge,
  accent = "emerald",
}: KpiTileProps) {
  const style = {
    "--lt-kpi-accent": ACCENT_MAP[accent],
  } as CSSProperties;

  return (
    <div className="lt-kpi-tile" style={style}>
      <div className="lt-kpi-label">
        <span>{label}</span>
        {badge}
      </div>
      <div className="lt-kpi-value lt-tabular">{value}</div>
      {meta ? <div className="lt-kpi-meta">{meta}</div> : null}
    </div>
  );
}
