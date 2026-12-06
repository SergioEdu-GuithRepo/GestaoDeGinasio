import { useEffect, useState } from "react";

export interface DonutSlice {
  id: string;
  label: string;
  value: number;
  color: string;
  formattedValue?: string;
}

interface DonutBreakdownChartProps {
  slices: DonutSlice[];
  centerValue: string;
  centerLabel: string;
  formatSliceValue?: (val: number) => string;
}

export function DonutBreakdownChart({
  slices,
  centerValue,
  centerLabel,
  formatSliceValue,
}: DonutBreakdownChartProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  const total = slices.reduce((acc, s) => acc + Math.max(0, s.value), 0);
  const activeSlice = slices.find((s) => s.id === selectedId) ?? null;

  const size = 192;
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const nonZeroCount = slices.filter((s) => s.value > 0).length;
  const gapPx = nonZeroCount > 1 ? 5.5 : 0;

  let cumulativeOffset = 0;
  const arcs = slices
    .filter((s) => s.value > 0)
    .map((slice) => {
      const pct = total > 0 ? slice.value / total : 0;
      const rawLength = pct * circumference;
      const visibleLength = Math.max(rawLength - gapPx, 2);
      const startOffset = cumulativeOffset;
      cumulativeOffset += rawLength;
      return {
        ...slice,
        pct,
        visibleLength,
        startOffset,
      };
    });

  const shownCenterValue = activeSlice
    ? (activeSlice.formattedValue ??
      (formatSliceValue ? formatSliceValue(activeSlice.value) : String(activeSlice.value)))
    : centerValue;
  const shownCenterLabel = activeSlice ? activeSlice.label : centerLabel;

  return (
    <div>
      {/* Segmented SVG Ring */}
      <div className="relative mx-auto my-2 flex h-48 w-48 items-center justify-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-full w-full -rotate-90 overflow-visible"
          role="img"
          aria-label={`${centerLabel}: ${centerValue}`}
        >
          {/* Base muted ring only when total === 0 so gaps between active arcs stay crisp */}
          {total === 0 && (
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="none"
              stroke="var(--bg-subtle)"
              strokeWidth={strokeWidth}
            />
          )}

          {arcs.map((arc) => {
            const isSelected = selectedId === arc.id;
            const isDimmed = selectedId !== null && !isSelected;
            return (
              <circle
                key={arc.id}
                cx={size / 2}
                cy={size / 2}
                r={radius}
                fill="none"
                stroke={arc.color}
                strokeWidth={isSelected ? strokeWidth + 4 : strokeWidth}
                strokeDasharray={`${mounted ? arc.visibleLength : 0} ${circumference}`}
                strokeDashoffset={-arc.startOffset}
                strokeLinecap="butt"
                opacity={isDimmed ? 0.35 : 1}
                onClick={() => setSelectedId((prev) => (prev === arc.id ? null : arc.id))}
                className="cursor-pointer motion-safe:transition-[stroke-dasharray,stroke-width,opacity] motion-safe:duration-[480ms] motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)]"
              />
            );
          })}
        </svg>

        {/* Center Readout */}
        <button
          type="button"
          onClick={() => setSelectedId(null)}
          className="pressable absolute inset-7 flex flex-col items-center justify-center rounded-full text-center focus-visible:outline-2 focus-visible:outline-[var(--brand-mid)]"
          aria-label={activeSlice ? "Limpar seleção do gráfico" : `${shownCenterLabel}: ${shownCenterValue}`}
        >
          <span className="tabular-nums text-[22px] leading-tight font-extrabold tracking-tight text-[var(--text-primary)]">
            {shownCenterValue}
          </span>
          <span className="mt-1 max-w-[115px] truncate text-[11px] font-semibold text-muted">
            {shownCenterLabel}
          </span>
          {activeSlice && (
            <span className="mt-0.5 text-[10px] font-bold text-[var(--brand-mid)]">
              {Math.round((activeSlice.value / Math.max(total, 1)) * 100)}%
            </span>
          )}
        </button>
      </div>

      {/* 2-Column Dot Percentage Legend (Screen 3 Style) */}
      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2.5">
        {slices.map((slice) => {
          const pct = total > 0 ? Math.round((slice.value / total) * 100) : 0;
          const isSelected = selectedId === slice.id;
          return (
            <button
              key={slice.id}
              type="button"
              onClick={() => setSelectedId((prev) => (prev === slice.id ? null : slice.id))}
              className={`row-interactive flex items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-left transition-[background-color,opacity,transform] duration-150 ${
                isSelected
                  ? "bg-[var(--brand-soft)] ring-1 ring-[var(--brand-mid)]/40"
                  : selectedId !== null
                    ? "opacity-55"
                    : ""
              }`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: slice.color }}
                />
                <span className="truncate text-xs font-medium text-muted">{slice.label}</span>
              </span>
              <span className="tabular-nums shrink-0 text-xs font-extrabold text-[var(--text-primary)]">
                {pct}%
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export interface TrendBarItem {
  id: string;
  label: string;
  value: number;
  tooltip: string;
}

interface TrendBarChartProps {
  items: TrendBarItem[];
  axisFormatter?: (v: number) => string;
}

export function TrendBarChart({ items, axisFormatter }: TrendBarChartProps) {
  const maxVal = Math.max(...items.map((i) => i.value), 1);
  const highestIdx = items.reduce(
    (bestIdx, item, idx, arr) => (item.value >= arr[bestIdx].value ? idx : bestIdx),
    0,
  );
  const [activeId, setActiveId] = useState<string>(items[highestIdx]?.id ?? "");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    if (!items.some((i) => i.id === activeId) && items[highestIdx]) {
      setActiveId(items[highestIdx].id);
    }
  }, [activeId, highestIdx, items]);

  const formatAxis =
    axisFormatter ??
    ((v: number) => {
      if (v >= 1000) return `${Math.round(v / 1000)}K`;
      return String(Math.round(v));
    });

  const ticks = [maxVal, maxVal * 0.66, maxVal * 0.33, 0];

  return (
    <div className="relative pt-8">
      <div className="flex items-end gap-3">
        {/* Bars grid */}
        <div
          className="grid flex-1 grid-cols-4 items-end gap-2.5 sm:gap-3.5"
          style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
        >
          {items.map((item) => {
            const ratio = Math.max(0.14, item.value / maxVal);
            const isActive = item.id === activeId;
            return (
              <div key={item.id} className="relative flex flex-col items-center">
                {/* Floating Forest Pill Tooltip above active bar */}
                <div
                  aria-hidden={!isActive}
                  className={`pointer-events-none absolute -top-8 z-10 whitespace-nowrap rounded-full bg-[var(--brand)] px-2.5 py-1 text-[10px] font-bold text-white shadow-sm motion-safe:transition-[opacity,transform] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.23,1,0.32,1)] ${
                    isActive ? "translate-y-0 opacity-100" : "translate-y-1.5 opacity-0"
                  }`}
                >
                  <span className="tabular-nums">{item.tooltip}</span>
                </div>

                {/* Clickable Bar Column */}
                <button
                  type="button"
                  onClick={() => setActiveId(item.id)}
                  aria-pressed={isActive}
                  aria-label={`${item.label}: ${item.tooltip}`}
                  className="group flex h-28 w-full flex-col items-center justify-end focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-mid)] rounded-lg"
                >
                  <span
                    style={{
                      height: `${Math.round(ratio * 100)}%`,
                      transform: mounted ? "scaleY(1)" : "scaleY(0.08)",
                    }}
                    className={`chart-bar-grow w-full max-w-[36px] rounded-t-xl ${
                      isActive
                        ? "bg-[var(--brand)] shadow-sm"
                        : "bg-[#9BB6A1]/65 group-hover:bg-[#7A9E83] dark:bg-[#3A5A48]/70 dark:group-hover:bg-[#4D7860]"
                    }`}
                  />
                </button>

                <span
                  className={`mt-2 truncate text-[11px] font-semibold transition-colors duration-150 ${
                    isActive ? "font-bold text-[var(--text-primary)]" : "text-muted"
                  }`}
                >
                  {item.label}
                </span>
              </div>
            );
          })}
        </div>

        {/* Right Y-axis ticks (Screen 3 Style) */}
        <div
          aria-hidden="true"
          className="mb-5 flex h-28 shrink-0 flex-col justify-between text-right text-[10px] font-semibold text-muted tabular-nums"
        >
          {ticks.map((t, idx) => (
            <span key={idx}>{formatAxis(t)}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
