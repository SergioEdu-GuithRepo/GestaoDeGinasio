import { useEffect, useRef, useState } from "react";
import { networkLoadingBus } from "../lib/loadingBus";

const SHOW_DELAY_MS = 120;
const COMPLETE_HOLD_MS = 220;

export function TopProgressBar() {
  const [phase, setPhase] = useState<"idle" | "active" | "finishing">("idle");
  const showTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearAll = () => {
      if (showTimerRef.current !== null) {
        window.clearTimeout(showTimerRef.current);
        showTimerRef.current = null;
      }
      if (finishTimerRef.current !== null) {
        window.clearTimeout(finishTimerRef.current);
        finishTimerRef.current = null;
      }
    };

    const handleState = (loading: boolean) => {
      clearAll();
      if (loading) {
        showTimerRef.current = window.setTimeout(() => {
          setPhase("active");
        }, SHOW_DELAY_MS);
      } else {
        setPhase((current) => {
          if (current === "idle") return "idle";
          finishTimerRef.current = window.setTimeout(() => {
            setPhase("idle");
          }, COMPLETE_HOLD_MS);
          return "finishing";
        });
      }
    };

    if (networkLoadingBus.isLoading()) {
      handleState(true);
    }

    const unsub = networkLoadingBus.subscribe(handleState);
    return () => {
      clearAll();
      unsub();
    };
  }, []);

  if (phase === "idle") return null;

  return (
    <div
      role="progressbar"
      aria-label="A processar pedido"
      aria-busy="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[2.5px] overflow-hidden bg-emerald-500/15"
    >
      <div
        className={`h-full w-full origin-left bg-gradient-to-r from-[#2d6a4f] via-[#52b788] to-[#95d5b2] ${
          phase === "finishing" ? "top-progress-finishing" : "top-progress-indeterminate"
        }`}
      />
    </div>
  );
}
