import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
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
  const prefersReduced = useReducedMotion();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === "Escape") onClose(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, open]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="lt-guide-backdrop"
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReduced ? undefined : { opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#020A07]/75 backdrop-blur-sm"
          style={{ perspective: 1100 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose(true);
          }}
        >
          <motion.div
            key="lt-guide-panel"
            initial={prefersReduced ? false : { opacity: 0, scale: 0.95, rotateX: 4, y: 12 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, scale: 0.96, rotateX: -2, y: 8 }}
            transition={{ type: "spring", stiffness: 340, damping: 28 }}
            className="w-full max-w-2xl rounded-2xl lt-3d-glass bg-[#0B2B20] overflow-hidden"
          >
            <div className="p-6 border-b border-[#D4AF37]/25 bg-[#071D16] text-[#F8FAF5] flex items-start justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#10B981] border border-[#F5D77A]/40 text-[#042419] grid place-items-center shrink-0 lt-3d-pill">
                  <Compass size={22} />
                </div>
                <div>
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-[#F5D77A]">
                    LandTrace AI Workspace Onboarding
                  </div>
                  <h2 id="onboarding-title" className="text-lg font-bold text-[#F8FAF5] mt-0.5">
                    Welcome to LandTrace AI{userName ? `, ${userName}` : ""}
                  </h2>
                  <p className="text-xs text-[#A7B8AC] mt-0.5">
                    Quick guide to getting started with your land records, documents, GIS maps, and AI assistant.
                  </p>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                aria-label="Close guide modal"
                onClick={() => onClose(true)}
                className="p-1.5 rounded-lg bg-[#0B2B20] border border-[#D4AF37]/30 text-[#F8FAF5] hover:border-[#F5D77A] transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4 bg-[#0B2B20]/95">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {GUIDE_PILLARS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.step}
                      to={item.to}
                      onClick={() => onClose(true)}
                      className="group rounded-xl border border-[#D4AF37]/25 bg-[#071D16]/75 lt-3d-card lt-3d-card--hover p-4 hover:border-[#D4AF37] flex flex-col justify-between gap-2.5 no-underline"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2 py-0.5 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-[11px] font-semibold text-[#F5D77A]">
                          {item.step}
                        </span>
                        <Icon size={17} className="text-[#A7B8AC] group-hover:text-[#10B981] transition-colors" />
                      </div>
                      <div>
                        <div className="text-sm font-bold text-[#F8FAF5] flex items-center gap-1.5">
                          <span>{item.title}</span>
                          <ArrowRight size={13} className="text-[#A7B8AC] group-hover:text-[#F5D77A] transition-colors" />
                        </div>
                        <p className="text-xs text-[#A7B8AC] mt-1 leading-relaxed">{item.desc}</p>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div className="lt-callout-legal" role="note">
                <AlertTriangle size={16} className="shrink-0 mt-0.5 text-amber-400" />
                <div>
                  <strong>Important:</strong> Automatic OCR text extraction assists you with reviewing uploaded files, but{" "}
                  <strong>OCR output is never legally verified land ownership</strong>. Always review extracted values manually.
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <Link
                  to="/how-it-works"
                  onClick={() => onClose(true)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#10B981] hover:text-[#F5D77A] hover:underline no-underline"
                >
                  <HelpCircle size={15} />
                  View Step-by-Step How It Works Page
                </Link>
                <Button variant="primary" size="sm" onClick={() => onClose(true)}>
                  Get Started
                </Button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
