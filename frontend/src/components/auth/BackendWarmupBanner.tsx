import { Loader2, RefreshCw, ShieldAlert } from "lucide-react";
import type { BackendWarmupStatus } from "../../hooks/useBackendWarmup";

interface BackendWarmupBannerProps {
  status: BackendWarmupStatus;
  errorMessage: string | null;
  onRetry: () => void;
}

export function BackendWarmupBanner({
  status,
  errorMessage,
  onRetry,
}: BackendWarmupBannerProps) {
  if (status === "waking") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 px-3.5 py-2.5 text-xs text-[#F5D77A] flex items-center gap-2.5"
      >
        <Loader2 size={15} className="animate-spin shrink-0 text-[#F5D77A]" />
        <span>Waking up backend server, please wait...</span>
      </div>
    );
  }

  if (status === "failed") {
    return (
      <div
        role="alert"
        className="rounded-xl border border-rose-500/45 bg-rose-950/45 px-3.5 py-2.5 text-xs text-rose-200 flex items-center justify-between gap-3 flex-wrap"
      >
        <span className="inline-flex items-center gap-2">
          <ShieldAlert size={15} className="shrink-0 text-rose-300" />
          <span>{errorMessage || "Unable to wake up backend server right now."}</span>
        </span>
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-rose-400/45 bg-rose-950/60 text-rose-100 hover:bg-rose-900/60 text-[11px] font-semibold cursor-pointer"
        >
          <RefreshCw size={12} />
          Retry Connection
        </button>
      </div>
    );
  }

  return null;
}
