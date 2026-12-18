import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertTriangle, ShieldAlert, X } from "lucide-react";
import { Button } from "./Button";

export interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  cancelLabel?: string;
  variant?: "danger" | "primary";
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  variant = "danger",
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  const prefersReduced = useReducedMotion();
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();
    const onKey = (evt: KeyboardEvent) => {
      if (evt.key === "Escape" && !busy) {
        onCancel();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel, open]);

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="lt-confirm-backdrop"
          initial={prefersReduced ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={prefersReduced ? undefined : { opacity: 0 }}
          transition={{ duration: 0.18 }}
          className="fixed inset-0 z-50 bg-[#020A07]/75 backdrop-blur-sm flex items-center justify-center p-4"
          style={{ perspective: 1000 }}
          role="dialog"
          aria-modal="true"
          aria-labelledby="lt-confirm-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busy) onCancel();
          }}
        >
          <motion.div
            key="lt-confirm-panel"
            initial={prefersReduced ? false : { opacity: 0, scale: 0.95, rotateX: 4, y: 10 }}
            animate={{ opacity: 1, scale: 1, rotateX: 0, y: 0 }}
            exit={prefersReduced ? undefined : { opacity: 0, scale: 0.96, rotateX: -2, y: 6 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            className="w-full max-w-md rounded-2xl lt-3d-glass overflow-hidden"
          >
            <div className="flex items-start justify-between gap-3 p-5 border-b border-[#D4AF37]/20 bg-[#0B2B20]">
              <div className="flex items-start gap-3">
                <div
                  className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 shadow-xs ${
                    variant === "danger"
                      ? "bg-rose-950/70 text-rose-300 border border-rose-500/45"
                      : "bg-[#10B981]/15 text-[#10B981] border border-[#10B981]/40"
                  }`}
                >
                  {variant === "danger" ? <AlertTriangle size={19} /> : <ShieldAlert size={19} />}
                </div>
                <div>
                  <h3 id="lt-confirm-modal-title" className="text-base font-bold text-[#F8FAF5]">
                    {title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#A7B8AC] mt-1 leading-relaxed">{description}</p>
                </div>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                aria-label="Close dialog"
                disabled={busy}
                onClick={onCancel}
                className="p-1.5 rounded-lg text-[#A7B8AC] hover:text-[#F5D77A] hover:bg-[#071D16] bg-transparent border-0 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <div className="px-5 py-3.5 bg-[#071D16]/90 flex items-center justify-end gap-2.5">
              <Button variant="secondary" size="sm" disabled={busy} onClick={onCancel}>
                {cancelLabel}
              </Button>
              <Button variant={variant} size="sm" isLoading={busy} onClick={onConfirm}>
                {confirmLabel}
              </Button>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
