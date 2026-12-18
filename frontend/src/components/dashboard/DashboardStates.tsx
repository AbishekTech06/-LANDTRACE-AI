import type { ReactNode } from "react";
import { MapPin, ShieldCheck, FileText, AlertTriangle, ArrowUpRight } from "lucide-react";
import { Badge } from "../design-system";
import { wktToIsometricSvg, wktToSvgPoints } from "../../lib/wktPreview";
import type { LandRecordItem } from "../../services/api";

export function SkeletonGrid({ count = 4 }: { count?: number }) {
  const colClass = count === 5 ? "lg:grid-cols-5" : count === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${colClass} gap-4`} aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-28 rounded-xl border border-[#D4AF37]/22 bg-[#0B2B20] p-4 space-y-3 shadow-card"
        >
          <div className="flex items-center justify-between">
            <div className="h-3 w-24 rounded-md lt-shimmer" />
            <div className="h-4 w-10 rounded-full lt-shimmer" />
          </div>
          <div className="h-7 w-16 rounded-md lt-shimmer" />
          <div className="h-3 w-36 rounded-md lt-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="lt-empty-panel lt-survey-grid flex flex-col items-center justify-center gap-3 lt-perspective-stage">
      <div className="w-12 h-12 rounded-2xl lt-3d-card grid place-items-center text-[#F5D77A] lt-3d-float">
        {icon}
      </div>
      <div className="space-y-1">
        <div className="text-sm font-bold text-[#F8FAF5]">{title}</div>
        <p className="text-xs sm:text-[13px] text-[#A7B8AC] max-w-md leading-relaxed mx-auto">
          {description}
        </p>
      </div>
      {action ? <div className="mt-1">{action}</div> : null}
    </div>
  );
}

export function statusBadgeVariant(
  status: string
): "emerald" | "amber" | "rose" | "cyan" | "teal" | "gold" | "neutral" {
  switch (status) {
    case "verified":
    case "approved":
    case "matched":
      return "emerald";
    case "in_review":
      return "teal";
    case "correction_requested":
    case "pending":
      return "amber";
    case "flagged":
    case "rejected":
    case "mismatch_detected":
      return "rose";
    default:
      return "neutral";
  }
}

export function LandParcelCard({
  record,
  onSelect,
  selected = false,
}: {
  record: LandRecordItem;
  onSelect: (record: LandRecordItem) => void;
  selected?: boolean;
}) {
  const iso = wktToIsometricSvg(record.geometry);
  const flatPoints = wktToSvgPoints(record.geometry);

  return (
    <button
      type="button"
      onClick={() => onSelect(record)}
      className={`group text-left w-full rounded-2xl border p-4 transition-all lt-3d-card lt-3d-card--hover cursor-pointer ${
        selected
          ? "border-[#D4AF37] ring-2 ring-[#D4AF37]/25 bg-[#10382A]"
          : "border-[#D4AF37]/22 hover:border-[#D4AF37]/60"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-14 h-14 p-1 shrink-0 rounded-xl bg-[#071D16] border border-[#D4AF37]/30 grid place-items-center shadow-xs group-hover:-translate-y-0.5 transition-transform">
            <svg width="46" height="46" viewBox="0 0 64 64" aria-hidden="true">
              {iso ? (
                <>
                  <polygon points={iso.shadowPoints} fill="rgba(2, 10, 7, 0.55)" />
                  {iso.sideFaces.map((pts, idx) => (
                    <polygon
                      key={idx}
                      points={pts}
                      fill="rgba(212, 175, 55, 0.22)"
                      stroke="rgba(245, 215, 122, 0.5)"
                      strokeWidth="0.9"
                    />
                  ))}
                  <polygon
                    points={iso.topPoints}
                    fill="rgba(16, 185, 129, 0.28)"
                    stroke="#D4AF37"
                    strokeWidth="2.1"
                  />
                  {iso.vertices.slice(0, 6).map((v, idx) => (
                    <circle key={idx} cx={v.x} cy={v.y} r="2.2" fill="#F5D77A" />
                  ))}
                </>
              ) : flatPoints ? (
                <polygon
                  points={flatPoints}
                  fill="rgba(16, 185, 129, 0.2)"
                  stroke="#D4AF37"
                  strokeWidth="2.4"
                />
              ) : (
                <circle cx="32" cy="32" r="6" fill="#D4AF37" />
              )}
            </svg>
          </div>
          <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-xs font-bold text-[#F5D77A] truncate">
                  {record.survey_number}
                </span>
                <ArrowUpRight
                  size={13}
                  className="text-[#A7B8AC] group-hover:text-[#10B981] transition-colors shrink-0"
                />
              </div>
              <div className="text-sm font-bold text-[#F8FAF5] truncate mt-0.5">{record.title}</div>
              <div className="text-xs text-[#A7B8AC] flex items-center gap-1 mt-0.5 truncate">
                <MapPin size={12} className="text-[#10B981] shrink-0" />
                <span className="truncate">
                  {record.village}, {record.district}
                </span>
              </div>
            </div>
          </div>
          <Badge variant={statusBadgeVariant(record.verification_status)} className="shrink-0">
            {record.verification_status.replace(/_/g, " ").toUpperCase()}
          </Badge>
        </div>

      <div className="mt-3 pt-2.5 border-t border-[#D4AF37]/15 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A7B8AC]">
        <span className="font-mono font-semibold text-[#F8FAF5]">
          {record.extent_acres.toFixed(2)} ac · {record.extent_hectares.toFixed(2)} ha
        </span>
        <span className="inline-flex items-center gap-1 text-[#A7B8AC]">
          <FileText size={12} /> {record.document_count} doc(s)
        </span>
        <span className="inline-flex items-center gap-1">
          {record.risk_level === "high" ? (
            <AlertTriangle size={12} className="text-rose-400" />
          ) : (
            <ShieldCheck size={12} className="text-[#10B981]" />
          )}
          <span className="capitalize font-medium text-[#F8FAF5]">{record.risk_level} risk</span>
        </span>
      </div>
    </button>
  );
}
