import { useState } from "react";
import { ChevronDown, ChevronUp, Info } from "lucide-react";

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
    <div className="rounded-lg border border-slate-200 bg-white px-4 py-3 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-700 min-w-0">
          <Info size={15} className="text-emerald-600 shrink-0" />
          <span className="font-semibold text-slate-900">About this tool:</span>
          <span className="truncate">{whatItDoes}</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          className="text-xs font-medium text-emerald-700 hover:text-emerald-800 inline-flex items-center gap-1 shrink-0"
        >
          <span>{expanded ? "Hide guide" : "How to use"}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {expanded ? (
        <div className="mt-3 pt-3 border-t border-slate-100 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-slate-600 leading-relaxed">
          <div>
            <div className="font-semibold text-slate-800 mb-0.5">Why you need it</div>
            <div>{whyNeeded}</div>
          </div>
          <div>
            <div className="font-semibold text-slate-800 mb-0.5">How to use</div>
            <div>{howToUse}</div>
          </div>
          <div>
            <div className="font-semibold text-slate-800 mb-0.5">Information required</div>
            <div>{requiredInputs}</div>
          </div>
          <div>
            <div className="font-semibold text-slate-800 mb-0.5">What happens next</div>
            <div>{whatHappensNext}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
