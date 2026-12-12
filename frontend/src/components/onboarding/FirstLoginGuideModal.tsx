import { Link } from "react-router-dom";
import {
  AlertTriangle,
  ArrowRight,
  Compass,
  FolderKanban,
  HelpCircle,
  Map as MapIcon,
  ScanText,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { Button } from "../design-system";

export interface FirstLoginGuideModalProps {
  open: boolean;
  userName?: string;
  onClose: (dontShowAgain?: boolean) => void;
}

const GUIDE_PILLARS = [
  {
    step: "Step 1",
    title: "Citizen Portfolio",
    desc: "Search existing land records or register your own parcel details.",
    to: "/citizen",
    icon: FolderKanban,
  },
  {
    step: "Step 2",
    title: "Document Intelligence",
    desc: "Upload a PDF or image deed to extract text and review OCR fields.",
    to: "/documents/upload",
    icon: ScanText,
  },
  {
    step: "Step 3",
    title: "GIS Explorer",
    desc: "View saved parcel boundaries and inspect selected parcel details on the map.",
    to: "/gis-map",
    icon: MapIcon,
  },
  {
    step: "Step 4",
    title: "Spatial Workbench",
    desc: "Validate boundary shapes, calculate parcel area, and check spatial overlaps.",
    to: "/workbench",
    icon: SlidersHorizontal,
  },
];

export function FirstLoginGuideModal({ open, userName, onClose }: FirstLoginGuideModalProps) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
    >
      <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden">
        <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white grid place-items-center shrink-0">
              <Compass size={18} />
            </div>
            <div>
              <h2 id="onboarding-title" className="text-lg font-bold text-slate-900">
                Welcome to LandTrace AI{userName ? `, ${userName}` : ""}
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Quick guide to getting started with your land records, documents, and maps.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close guide modal"
            onClick={() => onClose(true)}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {GUIDE_PILLARS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.step}
                  to={item.to}
                  onClick={() => onClose(true)}
                  className="group rounded-lg border border-slate-200 bg-white p-3.5 hover:border-emerald-500 hover:bg-emerald-50/30 transition-colors flex flex-col justify-between gap-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-emerald-700">{item.step}</span>
                    <Icon size={16} className="text-slate-500 group-hover:text-emerald-600" />
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-slate-900 flex items-center gap-1">
                      <span>{item.title}</span>
                      <ArrowRight size={13} className="text-slate-400 group-hover:text-emerald-600" />
                    </div>
                    <p className="text-xs text-slate-600 mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </Link>
              );
            })}
          </div>

          <div className="lt-callout-legal" role="note">
            <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-600" />
            <div>
              <strong>Important:</strong> Automatic OCR text extraction assists you with reviewing uploaded files, but{" "}
              <strong>OCR output is never legally verified land ownership</strong>. Always review extracted values manually.
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <Link
              to="/how-it-works"
              onClick={() => onClose(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline"
            >
              <HelpCircle size={15} />
              View Step-by-Step How It Works Page
            </Link>
            <div className="flex items-center gap-2">
              <Button variant="primary" size="sm" onClick={() => onClose(true)}>
                Get Started
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
