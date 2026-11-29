"use client";

import { Wind, Droplets, Thermometer, ShieldCheck, AlertTriangle } from "lucide-react";
import { getAqiMeta, formatWindDirection } from "@/lib/aqi-utils";
import { cn } from "@/lib/utils";

interface AqiGaugeProps {
  aqi: number;
  europeanAqi: number;
  dominantPollutant?: string;
  temperature: number;
  humidity: number;
  windSpeed: number;
  windDirection: number;
  city: string;
  updatedAt: string;
  alertThreshold?: number;
}

export function AqiGauge({
  aqi,
  europeanAqi,
  dominantPollutant,
  temperature,
  humidity,
  windSpeed,
  windDirection,
  city,
  updatedAt,
  alertThreshold = 120,
}: AqiGaugeProps) {
  const meta = getAqiMeta(aqi);
  const clamped = Math.min(500, Math.max(0, aqi));
  const pct = clamped / 500;

  // SVG semi-circular arc math
  const radius = 84;
  const circumference = Math.PI * radius;
  const strokeDashoffset = circumference * (1 - pct);
  const isAlert = aqi > alertThreshold;

  return (
    <div className="relative overflow-hidden rounded-2xl border border-slate-800/80 bg-slate-900/70 p-6 backdrop-blur-xl">
      <div
        className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full opacity-20 blur-3xl"
        style={{ backgroundColor: meta.color }}
      />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
            Live US AQI · {city}
          </p>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold",
                meta.bgClass,
                meta.textClass,
                meta.borderClass
              )}
            >
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: meta.color }}
              />
              {meta.category}
            </span>
            {isAlert && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-2.5 py-1 text-xs font-medium text-rose-300">
                <AlertTriangle className="h-3.5 w-3.5" />
                Exceeds {alertThreshold} limit
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {dominantPollutant && (
            <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-400">
              Main: <strong className="text-slate-200">{dominantPollutant}</strong>
            </span>
          )}
          <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-400">
            EU AQI: <strong className="text-slate-200">{europeanAqi}</strong>
          </span>
        </div>
      </div>

      <div className="mt-4 flex flex-col items-center justify-center">
        <div className="relative flex items-center justify-center">
          <svg
            width="220"
            height="128"
            viewBox="0 0 220 128"
            className="overflow-visible"
            role="img"
            aria-label={`Air Quality Index gauge showing ${aqi}, ${meta.category}`}
          >
            <path
              d="M 26 112 A 84 84 0 0 1 194 112"
              fill="none"
              stroke="#1e293b"
              strokeWidth="16"
              strokeLinecap="round"
            />
            <path
              d="M 26 112 A 84 84 0 0 1 194 112"
              fill="none"
              stroke={meta.color}
              strokeWidth="16"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-700 ease-out"
            />
          </svg>
          <div className="absolute bottom-2 flex flex-col items-center">
            <span className="text-5xl font-bold tracking-tight text-white tabular-nums">
              {aqi}
            </span>
            <span className="text-xs font-medium text-slate-400">0 – 500 Scale</span>
          </div>
        </div>
      </div>

      <div className="mt-5 rounded-xl border border-slate-800/70 bg-slate-950/50 p-3.5">
        <div className="flex items-start gap-2.5">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <p className="text-xs leading-relaxed text-slate-300">{meta.advice}</p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2.5">
        <div className="rounded-xl border border-slate-800/60 bg-slate-950/40 p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Thermometer className="h-3.5 w-3.5 text-amber-400" />
            Temp
          </div>
          <p className="mt-1 text-base font-semibold text-slate-100 tabular-nums">
            {temperature.toFixed(1)}°C
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/60 bg-slate-950/40 p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Droplets className="h-3.5 w-3.5 text-sky-400" />
            Humidity
          </div>
          <p className="mt-1 text-base font-semibold text-slate-100 tabular-nums">
            {humidity}%
          </p>
        </div>

        <div className="rounded-xl border border-slate-800/60 bg-slate-950/40 p-3">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Wind className="h-3.5 w-3.5 text-emerald-400" />
            Wind
          </div>
          <p className="mt-1 text-base font-semibold text-slate-100 tabular-nums">
            {windSpeed.toFixed(1)} <span className="text-xs font-normal text-slate-400">km/h {formatWindDirection(windDirection)}</span>
          </p>
        </div>
      </div>

      <p className="mt-3 text-right text-[11px] text-slate-400">
        Updated {new Date(updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </p>
    </div>
  );
}
