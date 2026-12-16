import type { ReactNode } from "react";
import { MapPin, ShieldCheck, FileText, AlertTriangle, ArrowUpRight } from "lucide-react";
import { Badge } from "../design-system";
import { wktToSvgPoints } from "../../lib/wktPreview";
import type { LandRecordItem } from "../../services/api";

export function SkeletonGrid({ count = 4 }: { count?: number }) {
  const colClass = count === 5 ? "lg:grid-cols-5" : count === 3 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-2 ${colClass} gap-4`} aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-28 rounded-xl border border-slate-200 bg-white p-4 space-y-3 shadow-card"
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
    <div className="lt-empty-panel lt-survey-grid flex flex-col items-center justify-center gap-3">
      <div className="w-11 h-11 rounded-xl bg-white border border-emerald-200 shadow-card grid place-items-center text-emerald-700">
        {icon}
      </div>
      <div className="space-y-1">
        <div className="text-sm font-bold text-slate-900">{title}</div>
        <p className="text-xs sm:text-[13px] text-slate-600 max-w-md leading-relaxed mx-auto">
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
  const points = wktToSvgPoints(record.geometry);

  return (
    <button
      type="button"
      onClick={() => onSelect(record)}
      className={`group text-left w-full rounded-2xl border p-4 transition-all bg-white shadow-card hover:shadow-md hover:-translate-y-0.5 ${
        selected
          ? "border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/20"
          : "border-slate-200 hover:border-blue-400/70"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-13 h-13 p-1 shrink-0 rounded-xl bg-gradient-to-br from-blue-50 via-cyan-50 to-emerald-50 border border-blue-200/80 grid place-items-center">
            <svg width="42" height="42" viewBox="0 0 64 64" aria-hidden="true">
              {points ? (
                <polygon
                  points={points}
                  fill="rgba(37, 99, 235, 0.14)"
                  stroke="#059669"
                  strokeWidth="2.4"
                />
              ) : (
                <circle cx="32" cy="32" r="6" fill="#2563eb" />
              )}
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-mono text-xs font-bold text-emerald-700 truncate">
                {record.survey_number}
              </span>
              <ArrowUpRight
                size={13}
                className="text-slate-400 group-hover:text-emerald-600 transition-colors shrink-0"
              />
            </div>
            <div className="text-sm font-bold text-slate-900 truncate mt-0.5">{record.title}</div>
            <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
              <MapPin size={12} className="text-emerald-600 shrink-0" />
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

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="font-mono font-semibold text-slate-800">
          {record.extent_acres.toFixed(2)} ac · {record.extent_hectares.toFixed(2)} ha
        </span>
        <span className="inline-flex items-center gap-1 text-slate-500">
          <FileText size={12} /> {record.document_count} doc(s)
        </span>
        <span className="inline-flex items-center gap-1">
          {record.risk_level === "high" ? (
            <AlertTriangle size={12} className="text-red-600" />
          ) : (
            <ShieldCheck size={12} className="text-emerald-600" />
          )}
          <span className="capitalize font-medium">{record.risk_level} risk</span>
        </span>
      </div>
    </button>
  );
}
