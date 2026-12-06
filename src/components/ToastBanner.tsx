import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, X } from "lucide-react";

interface ToastBannerProps {
  message: string | null;
  onDismiss: () => void;
  durationMs?: number;
}

const EXIT_ANIMATION_MS = 190;

export function ToastBanner({
  message,
  onDismiss,
  durationMs = 4000,
}: ToastBannerProps) {
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const remainingRef = useRef(durationMs);
  const startedAtRef = useRef(0);
  const dismissTimerRef = useRef<number | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (exitTimerRef.current !== null) {
      window.clearTimeout(exitTimerRef.current);
      exitTimerRef.current = null;
    }
  }, []);

  const triggerExit = useCallback(() => {
    clearTimers();
    setExiting(true);
    exitTimerRef.current = window.setTimeout(() => {
      setExiting(false);
      onDismiss();
    }, EXIT_ANIMATION_MS);
  }, [clearTimers, onDismiss]);

  useEffect(() => {
    clearTimers();
    if (!message) {
      setExiting(false);
      setPaused(false);
      return;
    }

    setExiting(false);
    setPaused(false);
    remainingRef.current = durationMs;
    startedAtRef.current = Date.now();
    dismissTimerRef.current = window.setTimeout(triggerExit, durationMs);

    return clearTimers;
  }, [message, durationMs, clearTimers, triggerExit]);

  const handlePause = () => {
    if (!message || exiting || paused) return;
    setPaused(true);
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    const elapsed = Date.now() - startedAtRef.current;
    remainingRef.current = Math.max(400, remainingRef.current - elapsed);
  };

  const handleResume = () => {
    if (!message || exiting || !paused) return;
    setPaused(false);
    startedAtRef.current = Date.now();
    dismissTimerRef.current = window.setTimeout(triggerExit, remainingRef.current);
  };

  if (!message || typeof document === "undefined") {
    return null;
  }

  return createPortal(
    <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 mx-auto max-w-md px-4">
      <div
        key={message}
        role="status"
        aria-live="polite"
        data-exiting={exiting ? "true" : "false"}
        data-paused={paused ? "true" : "false"}
        onMouseEnter={handlePause}
        onMouseLeave={handleResume}
        className="floating-toast pointer-events-auto relative overflow-hidden rounded-2xl border border-emerald-400/25 bg-[#102d1e]/95 px-3.5 py-3 text-white shadow-[0_14px_34px_-10px_rgba(6,20,12,0.55)] backdrop-blur-md"
      >
        <div className="flex items-center gap-3">
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-emerald-400/18 text-emerald-300">
            <Check className="h-4 w-4 stroke-[2.6]" aria-hidden="true" />
          </span>

          <p className="min-w-0 flex-1 text-[13px] font-semibold leading-snug text-[#eef7f0]">
            {message}
          </p>

          <button
            type="button"
            onClick={triggerExit}
            aria-label="Fechar notificação"
            className="pressable flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[#b7e4c7]/75 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        <div
          aria-hidden="true"
          className="floating-toast-bar absolute inset-x-0 bottom-0 h-[2.5px] bg-gradient-to-r from-emerald-400 via-[#74c69d] to-emerald-300"
          style={{ animationDuration: `${durationMs}ms` }}
        />
      </div>
    </div>,
    document.body,
  );
}
