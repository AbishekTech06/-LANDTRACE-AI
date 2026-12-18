import type { CSSProperties, ReactNode } from "react";
import { motion, useReducedMotion } from "framer-motion";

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
  blue: "#D4AF37",
  emerald: "#10B981",
  teal: "#10B981",
  cyan: "#F5D77A",
  violet: "#D4AF37",
  gold: "#D4AF37",
  amber: "#F59E0B",
  rose: "#EF4444",
  navy: "#10B981",
};

const ICON_BG_MAP: Record<KpiAccent, string> = {
  blue: "bg-[#D4AF37]/15 text-[#F5D77A] border-[#D4AF37]/35",
  emerald: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35",
  teal: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35",
  cyan: "bg-[#F5D77A]/15 text-[#F5D77A] border-[#F5D77A]/35",
  violet: "bg-[#D4AF37]/15 text-[#F5D77A] border-[#D4AF37]/35",
  gold: "bg-[#D4AF37]/18 text-[#F5D77A] border-[#D4AF37]/40",
  amber: "bg-amber-500/15 text-amber-300 border-amber-500/35",
  rose: "bg-rose-500/15 text-rose-300 border-rose-500/35",
  navy: "bg-[#10B981]/15 text-[#10B981] border-[#10B981]/35",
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
  const prefersReduced = useReducedMotion();
  const style = {
    "--lt-kpi-accent": ACCENT_MAP[accent],
  } as CSSProperties;

  return (
    <div className="lt-kpi-tile" style={style}>
      <div className="lt-kpi-label">
        <span className="inline-flex items-center gap-2 min-w-0">
          {icon ? (
            <span
              className={`w-7 h-7 rounded-lg border grid place-items-center shrink-0 shadow-xs ${ICON_BG_MAP[accent]}`}
            >
              {icon}
            </span>
          ) : null}
          <span className="truncate">{label}</span>
        </span>
        {badge}
      </div>
      <motion.div
        key={String(value)}
        initial={prefersReduced ? false : { opacity: 0.45, y: 4 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.28, ease: "easeOut" }}
        className="lt-kpi-value lt-tabular"
      >
        {value}
      </motion.div>
      {meta ? <div className="lt-kpi-meta truncate">{meta}</div> : null}
    </div>
  );
}
