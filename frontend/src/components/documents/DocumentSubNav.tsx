import { Link, useLocation } from "react-router-dom";
import {
  Activity,
  CopyCheck,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  GitCompare,
  ScanText,
  ShieldAlert,
  Tags,
  UploadCloud,
} from "lucide-react";
import type { DocumentIntelligenceItem } from "../../services/api";

const DOC_STUDIO_TABS = [
  { to: "/documents/upload", label: "Upload Center", icon: UploadCloud },
  { to: "/documents/processing", label: "Processing Monitor", icon: Activity },
  { to: "/documents/ocr", label: "OCR & Extraction", icon: ScanText },
  { to: "/documents/classification", label: "Classification", icon: Tags },
  { to: "/documents/compare", label: "Multi-Compare", icon: GitCompare },
  { to: "/documents/duplicates", label: "Duplicates", icon: CopyCheck },
  { to: "/documents/risk", label: "Risk Analysis", icon: ShieldAlert },
  { to: "/documents/review", label: "Human Review", icon: FileCheck2 },
  { to: "/documents/report", label: "Verification Report", icon: FileSpreadsheet },
];

export function DocumentSubNav({
  documents,
  selectedDocId,
  onSelectDocId,
}: {
  documents?: DocumentIntelligenceItem[];
  selectedDocId?: number | null;
  onSelectDocId?: (id: number) => void;
}) {
  const location = useLocation();
  const suffix = selectedDocId ? `?doc=${selectedDocId}` : "";

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-2.5 shadow-xs">
      <div className="flex flex-wrap gap-1.5" role="navigation" aria-label="Document intelligence workflow">
        {DOC_STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = location.pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={`${tab.to}${suffix}`}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all no-underline ${
                active
                  ? "bg-gradient-to-r from-blue-600 to-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-blue-700 hover:bg-blue-50/70"
              }`}
            >
              <Icon size={13} className={active ? "text-white" : "text-slate-500"} />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {documents && documents.length > 0 && onSelectDocId ? (
        <div className="flex flex-wrap items-center gap-3 pt-2.5 border-t border-slate-100">
          <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
            <FileText size={13} className="text-emerald-600" />
            Active Document:
          </span>
          <select
            aria-label="Select active document"
            className="lt-select max-w-md py-1.5 text-xs"
            value={selectedDocId ?? ""}
            onChange={(e) => onSelectDocId(Number(e.target.value))}
          >
            {documents.map((d) => (
              <option key={d.id} value={d.id}>
                #{d.id} · {d.original_filename || d.file_name} ({d.processing_status.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
      ) : null}
    </div>
  );
}
