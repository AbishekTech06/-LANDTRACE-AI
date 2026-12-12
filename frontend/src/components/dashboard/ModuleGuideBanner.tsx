import { useState } from "react";
import { ChevronDown, ChevronUp, Info, CheckCircle2, FileText, ArrowRightCircle } from "lucide-react";

export interface ModuleGuideBannerProps {
  whatItDoes: string;
  whyNeeded: string;
  howToUse: string;
  requiredInputs: string;
  whatHappensNext: string;
}

export function ModuleGuideBanner({
  whatItDoes,
  whyNeeded,
  howToUse,
  requiredInputs,
  whatHappensNext,
}: ModuleGuideBannerProps) {
  const [expanded, setExpanded] = useState(false);

  return (
    <div className="rounded-xl border border-slate-200/90 bg-white/95 px-4 py-3 shadow-card">
      <div className="flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-slate-700 min-w-0">
          <div className="w-6 h-6 rounded-md bg-emerald-50 border border-emerald-200 grid place-items-center text-emerald-700 shrink-0 mt-0.5 sm:mt-0">
            <Info size={14} />
          </div>
          <div className="leading-relaxed">
            <span className="font-semibold text-slate-900 mr-1.5">About this workspace:</span>
            <span className="text-slate-600">{whatItDoes}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="px-2.5 py-1 rounded-lg border border-emerald-200/80 bg-emerald-50/70 text-xs font-semibold text-emerald-700 hover:bg-emerald-100/70 inline-flex items-center gap-1 shrink-0 transition-colors"
        >
          <span>{expanded ? "Hide guide" : "How to use"}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {expanded ? (
        <div className="mt-3 pt-3 border-t border-slate-100 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-600 leading-relaxed lt-page-enter">
          <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
            <div className="font-semibold text-slate-800 mb-1 flex items-center gap-1.5">
              <CheckCircle2 size={13} className="text-emerald-600" />
              Why you need it
            </div>
            <div>{whyNeeded}</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
            <div className="font-semibold text-slate-800 mb-1 flex items-center gap-1.5">
              <Info size={13} className="text-teal-600" />
              How to use
            </div>
            <div>{howToUse}</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
            <div className="font-semibold text-slate-800 mb-1 flex items-center gap-1.5">
              <FileText size={13} className="text-amber-600" />
              Information required
            </div>
            <div>{requiredInputs}</div>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-100">
            <div className="font-semibold text-slate-800 mb-1 flex items-center gap-1.5">
              <ArrowRightCircle size={13} className="text-emerald-600" />
              What happens next
            </div>
            <div>{whatHappensNext}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
