import type { ReactNode } from "react";
import { MapPin, ShieldCheck, FileText, AlertTriangle } from "lucide-react";
import { Badge } from "../design-system";
import { wktToSvgPoints } from "../../lib/wktPreview";
import type { LandRecordItem } from "../../services/api";

export function SkeletonGrid({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-busy="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-24 rounded-lg border border-slate-200 bg-white animate-pulse p-4 space-y-2.5"
        >
          <div className="h-3 w-24 rounded bg-slate-200" />
          <div className="h-6 w-16 rounded bg-slate-200" />
          <div className="h-3 w-32 rounded bg-slate-100" />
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
    <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/70 p-8 text-center flex flex-col items-center gap-2.5">
      <div className="w-10 h-10 rounded-lg bg-emerald-50 border border-emerald-200 grid place-items-center text-emerald-700">
        {icon}
      </div>
      <div className="text-sm font-semibold text-slate-900">{title}</div>
      <p className="text-xs text-slate-600 max-w-md leading-relaxed">{description}</p>
      {action ? <div className="mt-1.5">{action}</div> : null}
    </div>
  );
}

export function statusBadgeVariant(
  status: string
): "emerald" | "amber" | "rose" | "cyan" | "gold" | "neutral" {
  switch (status) {
    case "verified":
    case "approved":
    case "matched":
      return "emerald";
    case "in_review":
      return "cyan";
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
      className={`text-left w-full rounded-lg border p-4 transition-colors bg-white hover:border-emerald-500 ${
        selected
          ? "border-emerald-600 ring-2 ring-emerald-500/20"
          : "border-slate-200"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-12 h-12 shrink-0 rounded-md bg-slate-50 border border-slate-200 grid place-items-center">
            <svg width="44" height="44" viewBox="0 0 64 64" aria-hidden="true">
              {points ? (
                <polygon
                  points={points}
                  fill="rgba(5, 150, 105, 0.16)"
                  stroke="#059669"
                  strokeWidth="2.2"
                />
              ) : (
                <circle cx="32" cy="32" r="6" fill="#059669" />
              )}
            </svg>
          </div>
          <div className="min-w-0">
            <div className="font-mono text-xs font-semibold text-emerald-700 truncate">
              {record.survey_number}
            </div>
            <div className="text-sm font-semibold text-slate-900 truncate mt-0.5">
              {record.title}
            </div>
            <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
              <MapPin size={12} className="text-emerald-600 shrink-0" />
              <span>
                {record.village}, {record.district}
              </span>
            </div>
          </div>
        </div>
        <Badge variant={statusBadgeVariant(record.verification_status)}>
          {record.verification_status.replace(/_/g, " ").toUpperCase()}
        </Badge>
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
        <span className="font-mono text-slate-800">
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
          <span className="capitalize">{record.risk_level} risk</span>
        </span>
      </div>
    </button>
  );
}
