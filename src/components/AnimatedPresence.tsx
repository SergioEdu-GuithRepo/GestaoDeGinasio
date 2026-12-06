import { type ReactNode, useEffect, useRef, useState } from "react";
import { nextPresenceState, type PresenceState } from "../lib/presence";

interface AnimatedPresenceProps {
  show: boolean;
  exitMs?: number;
  variant?: "scale" | "slide";
  className?: string;
  children: ReactNode;
}

export function AnimatedPresence({
  show,
  exitMs = 175,
  variant = "scale",
  className = "",
  children,
}: AnimatedPresenceProps) {
  const [state, setState] = useState<PresenceState>(show ? "open" : "unmounted");
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setState((prev) => {
      const next = nextPresenceState(prev, show);
      if (next === "closing") {
        timerRef.current = window.setTimeout(() => {
          setState("unmounted");
          timerRef.current = null;
        }, exitMs);
      }
      return next;
    });

    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [show, exitMs]);

  if (state === "unmounted") return null;

  return (
    <div data-presence={state} data-variant={variant} className={`presence-surface ${className}`}>
      {children}
    </div>
  );
}
