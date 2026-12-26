import { useCallback, useEffect, useRef, useState } from "react";
import {
  warmupBackendHealth,
  type BackendWarmupOptions,
} from "../services/api";

export type BackendWarmupStatus = "checking" | "waking" | "ready" | "failed" | "skipped";

export interface UseBackendWarmupReturn {
  status: BackendWarmupStatus;
  errorMessage: string | null;
  isWaking: boolean;
  isBlocked: boolean;
  retryWarmup: () => void;
  ensureReady: () => Promise<boolean>;
}

export function useBackendWarmup(options: BackendWarmupOptions = {}): UseBackendWarmupReturn {
  const [status, setStatus] = useState<BackendWarmupStatus>("checking");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const promiseRef = useRef<Promise<boolean> | null>(null);
  const mountedRef = useRef(true);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const startWarmup = useCallback(() => {
    abortRef.current?.abort();
    const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
    abortRef.current = controller;

    if (mountedRef.current) {
      setStatus("checking");
      setErrorMessage(null);
    }

    // Show waking banner if the initial health check takes noticeably long (Render cold start hang)
    const slowTimer = setTimeout(() => {
      if (mountedRef.current) {
        setStatus((prev) => (prev === "checking" ? "waking" : prev));
      }
    }, 1_200);

    const run = warmupBackendHealth(
      {
        ...optionsRef.current,
        onWaking: (attempt, elapsedMs) => {
          clearTimeout(slowTimer);
          if (mountedRef.current) {
            setStatus("waking");
          }
          optionsRef.current.onWaking?.(attempt, elapsedMs);
        },
      },
      controller?.signal
    )
      .then(() => {
        clearTimeout(slowTimer);
        if (mountedRef.current && !controller?.signal.aborted) {
          setStatus("ready");
          setErrorMessage(null);
        }
        return true;
      })
      .catch((err: unknown) => {
        clearTimeout(slowTimer);
        if (controller?.signal.aborted) {
          return false;
        }
        if (err instanceof Error && err.name === "NonRetryableHealthStatusError") {
          // Non-5xx status (e.g., 404 in legacy unit-test mocks without /health): allow form submit
          if (mountedRef.current) {
            setStatus("skipped");
            setErrorMessage(null);
          }
          return true;
        }
        if (mountedRef.current) {
          setStatus("failed");
          setErrorMessage(
            err instanceof Error
              ? err.message
              : "Unable to reach the backend server right now. Please try again."
          );
        }
        return false;
      });

    promiseRef.current = run;
    return run;
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void startWarmup();
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, [startWarmup]);

  const ensureReady = useCallback(async (): Promise<boolean> => {
    if (status === "ready" || status === "skipped") return true;
    if (status === "failed") return false;
    if (promiseRef.current) {
      return promiseRef.current;
    }
    return startWarmup();
  }, [startWarmup, status]);

  const retryWarmup = useCallback(() => {
    void startWarmup();
  }, [startWarmup]);

  return {
    status,
    errorMessage,
    isWaking: status === "waking",
    isBlocked: status === "waking" || status === "failed",
    retryWarmup,
    ensureReady,
  };
}
