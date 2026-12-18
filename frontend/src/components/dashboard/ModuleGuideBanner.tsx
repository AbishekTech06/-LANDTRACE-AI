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
    <div className="rounded-xl border border-[#D4AF37]/24 bg-[#0B2B20]/85 backdrop-blur-md px-4 py-3 shadow-card">
      <div className="flex flex-wrap sm:flex-nowrap items-start sm:items-center justify-between gap-3">
        <div className="flex items-start sm:items-center gap-2.5 text-xs text-[#F8FAF5] min-w-0">
          <div className="w-6 h-6 rounded-md bg-[#D4AF37]/15 border border-[#D4AF37]/35 grid place-items-center text-[#F5D77A] shrink-0 mt-0.5 sm:mt-0">
            <Info size={14} />
          </div>
          <div className="leading-relaxed">
            <span className="font-semibold text-[#F8FAF5] mr-1.5">About this workspace:</span>
            <span className="text-[#A7B8AC]">{whatItDoes}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((prev) => !prev)}
          aria-expanded={expanded}
          className="px-2.5 py-1 rounded-lg border border-[#D4AF37]/35 bg-[#071D16]/85 text-xs font-semibold text-[#F5D77A] hover:border-[#F5D77A] inline-flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
        >
          <span>{expanded ? "Hide guide" : "How to use"}</span>
          {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {expanded ? (
        <div className="mt-3 pt-3 border-t border-[#D4AF37]/20 grid sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs text-[#A7B8AC] leading-relaxed lt-page-enter">
          <div className="rounded-lg bg-[#071D16]/85 p-2.5 border border-[#D4AF37]/20">
            <div className="font-semibold text-[#F8FAF5] mb-1 flex items-center gap-1.5">
              <CheckCircle2 size={13} className="text-[#10B981]" />
              Why you need it
            </div>
            <div>{whyNeeded}</div>
          </div>
          <div className="rounded-lg bg-[#071D16]/85 p-2.5 border border-[#D4AF37]/20">
            <div className="font-semibold text-[#F8FAF5] mb-1 flex items-center gap-1.5">
              <Info size={13} className="text-[#F5D77A]" />
              How to use
            </div>
            <div>{howToUse}</div>
          </div>
          <div className="rounded-lg bg-[#071D16]/85 p-2.5 border border-[#D4AF37]/20">
            <div className="font-semibold text-[#F8FAF5] mb-1 flex items-center gap-1.5">
              <FileText size={13} className="text-amber-400" />
              Information required
            </div>
            <div>{requiredInputs}</div>
          </div>
          <div className="rounded-lg bg-[#071D16]/85 p-2.5 border border-[#D4AF37]/20">
            <div className="font-semibold text-[#F8FAF5] mb-1 flex items-center gap-1.5">
              <ArrowRightCircle size={13} className="text-[#10B981]" />
              What happens next
            </div>
            <div>{whatHappensNext}</div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
