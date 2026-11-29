"use client";

import { POLLUTANT_DEFINITIONS } from "@/lib/aqi-utils";
import { cn } from "@/lib/utils";

interface PollutantValues {
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
  so2: number;
  co: number;
}

interface PollutantGridProps {
  values: PollutantValues;
}

export function PollutantGrid({ values }: PollutantGridProps) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {POLLUTANT_DEFINITIONS.map((def) => {
        const val = values[def.key];
        const ratio = val / def.safeLimit;
        const pct = Math.min(100, Math.round(ratio * 100));

        const statusColor =
          ratio <= 0.6
            ? "bg-emerald-400"
            : ratio <= 1.0
              ? "bg-amber-400"
              : ratio <= 1.5
                ? "bg-orange-400"
                : "bg-rose-500";

        const badgeText =
          ratio <= 0.6
            ? "Low"
            : ratio <= 1.0
              ? "Within Limit"
              : ratio <= 1.5
                ? "Elevated"
                : "High";

        const badgeClass =
          ratio <= 0.6
            ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/20"
            : ratio <= 1.0
              ? "text-amber-400 bg-amber-500/10 border-amber-500/20"
              : ratio <= 1.5
                ? "text-orange-400 bg-orange-500/10 border-orange-500/20"
                : "text-rose-400 bg-rose-500/10 border-rose-500/20";

        return (
          <div
            key={def.key}
            className="flex flex-col justify-between rounded-2xl border border-slate-800/80 bg-slate-900/70 p-4 transition-colors hover:border-slate-700"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-sm font-bold text-slate-100">{def.formula}</span>
                  <p className="text-xs text-slate-400">{def.name}</p>
                </div>
                <span
                  className={cn(
                    "rounded-full border px-2 py-0.5 text-[11px] font-medium",
                    badgeClass
                  )}
                >
                  {badgeText}
                </span>
              </div>

              <div className="mt-3 flex items-baseline gap-1.5">
                <span className="text-2xl font-bold text-white tabular-nums">
                  {def.key === "co" ? val.toFixed(0) : val.toFixed(1)}
                </span>
                <span className="text-xs text-slate-400">{def.unit}</span>
              </div>
            </div>

            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
                <span>WHO 24h Guideline</span>
                <span className="tabular-nums">
                  {def.safeLimit} {def.unit}
                </span>
              </div>
              <div
                className="h-2 w-full overflow-hidden rounded-full bg-slate-800"
                role="progressbar"
                aria-label={`${def.formula} concentration relative to WHO 24-hour guideline`}
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className={cn("h-full rounded-full transition-all duration-500", statusColor)}
                  style={{ width: `${Math.max(4, pct)}%` }}
                />
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-slate-400">
                {def.description}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
