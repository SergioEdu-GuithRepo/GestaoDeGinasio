import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  options: ReadonlyArray<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  fullWidth?: boolean;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  fullWidth = false,
}: SegmentedControlProps<T>) {
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [clip, setClip] = useState<{ left: number; right: number; ready: boolean }>({
    left: 0,
    right: 0,
    ready: false,
  });

  const measure = useCallback(() => {
    const track = trackRef.current;
    const idx = options.findIndex((opt) => opt.value === value);
    const btn = tabRefs.current[idx];
    if (!track || !btn) return;
    const totalWidth = track.scrollWidth;
    const left = btn.offsetLeft;
    const right = Math.max(0, totalWidth - (btn.offsetLeft + btn.offsetWidth));
    setClip({ left, right, ready: true });
  }, [options, value]);

  useLayoutEffect(() => {
    measure();
  }, [measure]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => measure());
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure]);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    let nextIdx = idx;
    if (e.key === "ArrowRight") nextIdx = (idx + 1) % options.length;
    else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + options.length) % options.length;
    else if (e.key === "Home") nextIdx = 0;
    else if (e.key === "End") nextIdx = options.length - 1;
    else return;

    e.preventDefault();
    onChange(options[nextIdx].value);
    tabRefs.current[nextIdx]?.focus();
  };

  return (
    <div className="no-scrollbar overflow-x-auto rounded-full bg-[var(--bg-well)] p-1">
      <div
        ref={trackRef}
        role="tablist"
        aria-label={ariaLabel}
        className={`relative flex items-center gap-1 ${fullWidth ? "w-full" : "w-max min-w-full"}`}
      >
        {/* Sliding Forest Green Active Pill animated purely via compositor-friendly clip-path */}
        {clip.ready && (
          <span
            aria-hidden="true"
            style={{
              clipPath: `inset(0px ${clip.right}px 0px ${clip.left}px round 9999px)`,
            }}
            className="pointer-events-none absolute inset-0 rounded-full bg-[var(--brand)] shadow-sm motion-safe:transition-[clip-path] motion-safe:duration-[240ms] motion-safe:ease-[cubic-bezier(0.77,0,0.175,1)]"
          />
        )}

        {options.map((opt, idx) => {
          const selected = opt.value === value;
          return (
            <button
              key={opt.value}
              ref={(node) => {
                tabRefs.current[idx] = node;
              }}
              type="button"
              role="tab"
              aria-selected={selected}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(opt.value)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={`relative z-10 flex shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-bold transition-[color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--brand-mid)] ${
                fullWidth ? "flex-1" : ""
              } ${selected ? "text-white" : "text-muted hover:text-[var(--text-primary)]"}`}
            >
              <span className="truncate">{opt.label}</span>
              {opt.count !== undefined && (
                <span
                  className={`tabular-nums rounded-full px-1.5 py-0.5 text-[10px] leading-none font-extrabold transition-colors duration-150 ${
                    selected
                      ? "bg-white/20 text-white"
                      : "bg-black/[0.06] text-muted dark:bg-white/[0.09]"
                  }`}
                >
                  {opt.count}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
