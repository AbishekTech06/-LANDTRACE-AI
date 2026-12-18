import { motion } from "framer-motion";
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
    <div className="rounded-xl lt-3d-card p-3 space-y-2.5">
      <div className="flex flex-wrap gap-1.5" role="navigation" aria-label="Document intelligence workflow">
        {DOC_STUDIO_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = location.pathname === tab.to;
          return (
            <Link
              key={tab.to}
              to={`${tab.to}${suffix}`}
              className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors no-underline ${
                active
                  ? "text-[#042419] font-semibold"
                  : "text-[#A7B8AC] hover:text-[#F5D77A] hover:bg-[#10382A]/75"
              }`}
            >
              {active ? (
                <motion.span
                  layoutId="doc-subnav-pill"
                  transition={{ type: "spring", stiffness: 450, damping: 32 }}
                  aria-hidden="true"
                  className="absolute inset-0 rounded-lg bg-[#10B981] lt-3d-pill -z-0"
                />
              ) : null}
              <Icon size={13} className={`relative z-10 ${active ? "text-[#042419]" : "text-[#A7B8AC]"}`} />
              <span className="relative z-10">{tab.label}</span>
            </Link>
          );
        })}
      </div>

      {documents && documents.length > 0 && onSelectDocId ? (
        <div className="flex flex-wrap items-center gap-3 pt-2.5 border-t border-[#D4AF37]/20">
          <span className="text-xs font-semibold text-[#F8FAF5] flex items-center gap-1.5">
            <FileText size={13} className="text-[#F5D77A]" />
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
