import { useEffect } from "react";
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
  useEffect(() => {
    if (!open) return;
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") onClose(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="onboarding-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose(true);
      }}
    >
      <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-elevated overflow-hidden lt-page-enter">
        <div className="p-6 border-b border-blue-200/50 bg-gradient-to-r from-blue-600 via-teal-600 to-emerald-600 text-white flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/15 border border-white/25 text-white grid place-items-center shrink-0 backdrop-blur-sm">
              <Compass size={22} />
            </div>
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-100">
                LandTrace AI Workspace Onboarding
              </div>
              <h2 id="onboarding-title" className="text-lg font-bold text-white mt-0.5">
                Welcome to LandTrace AI{userName ? `, ${userName}` : ""}
              </h2>
              <p className="text-xs text-blue-50 mt-0.5">
                Quick guide to getting started with your land records, documents, GIS maps, and AI assistant.
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close guide modal"
            onClick={() => onClose(true)}
            className="p-1.5 rounded-lg bg-white/15 border border-white/20 text-white hover:bg-white/25 transition-colors cursor-pointer"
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
                  className="group rounded-xl border border-slate-200 bg-white p-4 hover:border-emerald-500 hover:bg-emerald-50/40 transition-all shadow-card flex flex-col justify-between gap-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-semibold text-emerald-700">
                      {item.step}
                    </span>
                    <Icon size={17} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{item.title}</span>
                      <ArrowRight size={13} className="text-slate-400 group-hover:text-emerald-600 transition-colors" />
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
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:underline"
            >
              <HelpCircle size={15} />
              View Step-by-Step How It Works Page
            </Link>
            <Button variant="primary" size="sm" onClick={() => onClose(true)}>
              Get Started
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
