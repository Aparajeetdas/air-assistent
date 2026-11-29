"use client";

import { useState } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
import { Sparkles, Clock } from "lucide-react";
import type { HourlyPoint } from "@/lib/aqi-utils";
import { findCleanestWindow } from "@/lib/aqi-utils";
import { cn } from "@/lib/utils";

interface ForecastChartProps {
  hourly: HourlyPoint[];
}

export function ForecastChart({ hourly }: ForecastChartProps) {
  const [metric, setMetric] = useState<"aqi" | "pm25">("aqi");
  const { bestHour, windowLabel } = findCleanestWindow(hourly);

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-5 backdrop-blur-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-white">
            24-Hour Air Quality Forecast
          </h3>
          <p className="text-xs text-slate-400">
            Hourly trendline to plan outdoor workouts and ventilation
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Forecast metric selector"
            className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1"
          >
            <button
              type="button"
              aria-pressed={metric === "aqi"}
              onClick={() => setMetric("aqi")}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                metric === "aqi"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              )}
            >
              US AQI
            </button>
            <button
              type="button"
              aria-pressed={metric === "pm25"}
              onClick={() => setMetric("pm25")}
              className={cn(
                "rounded-md px-3 py-1 text-xs font-medium transition-colors",
                metric === "pm25"
                  ? "bg-sky-500 text-slate-950"
                  : "text-slate-300 hover:text-white"
              )}
            >
              PM2.5 (µg/m³)
            </button>
          </div>
        </div>
      </div>

      {bestHour && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs text-emerald-300">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <span>
              <strong>Cleanest Window:</strong> {windowLabel}
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-emerald-200">
            <Clock className="h-3.5 w-3.5" />
            <span>
              Lowest forecast AQI: <strong>{bestHour.aqi}</strong> ({bestHour.pm25} µg/m³)
            </span>
          </div>
        </div>
      )}

      <div className="mt-5 h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={hourly} margin={{ top: 8, right: 10, left: -18, bottom: 0 }}>
            <defs>
              <linearGradient id="aqiGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.45} />
                <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="pm25Gradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
            <XAxis
              dataKey="label"
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
              interval={3}
            />
            <YAxis
              stroke="#64748b"
              fontSize={11}
              tickLine={false}
              axisLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f172a",
                borderColor: "#1e293b",
                borderRadius: "12px",
                fontSize: "12px",
                color: "#f8fafc",
              }}
            />
            <Area
              type="monotone"
              dataKey={metric}
              name={metric === "aqi" ? "US AQI" : "PM2.5 (µg/m³)"}
              stroke={metric === "aqi" ? "#38bdf8" : "#10b981"}
              strokeWidth={2.5}
              fill={metric === "aqi" ? "url(#aqiGradient)" : "url(#pm25Gradient)"}
              activeDot={{ r: 5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
