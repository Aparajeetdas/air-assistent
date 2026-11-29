"use client";

import dynamic from "next/dynamic";
import { useState, useEffect, useCallback } from "react";
import { Wind, X, Layers, ArrowUpRight, AlertCircle } from "lucide-react";
import { LocationSearch } from "@/components/LocationSearch";
import { useAeroPulse } from "@/components/AeroPulseProvider";
import { getAqiMeta, formatWindDirection, findCleanestWindow } from "@/lib/aqi-utils";
import type { StationPoint, AirQualitySnapshot } from "@/lib/weather-client";
import { cn } from "@/lib/utils";

const UrbanMap = dynamic(() => import("@/components/UrbanMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[540px] w-full items-center justify-center rounded-2xl border border-slate-800 bg-slate-900/50 text-sm text-slate-400">
      Loading interactive urban map...
    </div>
  ),
});

export default function MapPage() {
  const [center, setCenter] = useState<[number, number]>([37.7749, -122.4194]);
  const [cityName, setCityName] = useState("San Francisco");
  const [stations, setStations] = useState<StationPoint[]>([]);
  const [compared, setCompared] = useState<StationPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { updateLocationContext } = useAeroPulse();

  const loadMapData = useCallback(
    async (loc: { latitude: number; longitude: number; name?: string }) => {
      setLoading(true);
      setErrorMsg(null);
      setCenter([loc.latitude, loc.longitude]);
      if (loc.name) setCityName(loc.name);

      try {
        const params = new URLSearchParams({
          lat: String(loc.latitude),
          lon: String(loc.longitude),
          stations: "true",
        });
        if (loc.name) params.set("name", loc.name);

        const res = await fetch(`/api/aqi?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`API returned ${res.status}`);
        }
        const data: AirQualitySnapshot & { stations?: StationPoint[] } =
          await res.json();
        const list = data.stations ?? [];
        setStations(list);
        setCompared(list.slice(0, 2));
        if (data.source === "fallback") {
          setErrorMsg(
            "Open-Meteo station feed is temporarily unreachable. Showing estimated district telemetry."
          );
        }
        if (data.current && data.location) {
          const best = findCleanestWindow(data.hourly ?? []);
          updateLocationContext({
            city: data.location.name,
            aqi: data.current.aqi,
            pm25: data.current.pm25,
            pm10: data.current.pm10,
            o3: data.current.o3,
            no2: data.current.no2,
            temperature: data.current.temperature,
            windSpeed: data.current.windSpeed,
            cleanestWindow: best.windowLabel,
          });
        }
      } catch {
        setErrorMsg("Unable to load map stations from Open-Meteo. Please try again.");
      } finally {
        setLoading(false);
      }
    },
    [updateLocationContext]
  );

  useEffect(() => {
    loadMapData({
      latitude: 37.7749,
      longitude: -122.4194,
      name: "San Francisco",
    });
  }, [loadMapData]);

  function handleToggleCompare(station: StationPoint) {
    setCompared((prev) => {
      const exists = prev.some((s) => s.id === station.id);
      if (exists) {
        return prev.filter((s) => s.id !== station.id);
      }
      if (prev.length >= 3) {
        return [...prev.slice(1), station];
      }
      return [...prev, station];
    });
  }

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Interactive Urban Pollution Map
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Explore station-level AQI overlays, wind vectors, and compare up to 3 neighborhoods side-by-side.
          </p>
        </div>

        <LocationSearch
          currentLabel={cityName}
          onSelectLocation={(loc) =>
            loadMapData({
              latitude: loc.latitude,
              longitude: loc.longitude,
              name: loc.name,
            })
          }
        />
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 sm:text-sm">
          <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <UrbanMap
            center={center}
            stations={stations}
            comparedIds={compared.map((s) => s.id)}
            onToggleCompare={handleToggleCompare}
          />
        </div>

        {/* Station List & Quick Selector */}
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/70 p-4 lg:col-span-4">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
              <Layers className="h-4 w-4 text-sky-400" />
              {cityName} Sensors
            </h2>
            <span className="text-xs text-slate-400">
              {loading ? "Syncing..." : `${stations.length} active`}
            </span>
          </div>

          <div className="space-y-2.5">
            {stations.map((station) => {
              const meta = getAqiMeta(station.aqi);
              const isSelected = compared.some((c) => c.id === station.id);
              return (
                <button
                  key={station.id}
                  type="button"
                  onClick={() => handleToggleCompare(station)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border p-3 text-left transition-colors",
                    isSelected
                      ? "border-sky-500/50 bg-sky-500/10"
                      : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                  )}
                >
                  <div>
                    <p className="text-xs font-semibold text-white">
                      {station.district}
                    </p>
                    <p className="text-[11px] text-slate-400">{station.name}</p>
                    <div className="mt-1.5 flex items-center gap-2 text-[11px] text-slate-400">
                      <span>PM2.5: {station.pm25} µg/m³</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Wind className="h-3 w-3 text-sky-400" />
                        {station.windSpeed} km/h {formatWindDirection(station.windDirection)}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span
                      className="rounded-lg px-2 py-0.5 text-xs font-bold text-slate-950"
                      style={{ backgroundColor: meta.color }}
                    >
                      {station.aqi}
                    </span>
                    <span className="text-[10px] text-slate-400">
                      {isSelected ? "Comparing" : "Click to compare"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Neighborhood Comparison Drawer */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">
              Neighborhood Comparison ({compared.length}/3 Districts)
            </h2>
            <p className="text-xs text-slate-400">
              Select up to 3 monitoring stations from the map or list to compare air quality side-by-side.
            </p>
          </div>
        </div>

        {compared.length === 0 ? (
          <p className="mt-4 text-xs text-slate-400">
            No districts selected yet. Click any station pin on the map to add it.
          </p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
            {compared.map((item) => {
              const meta = getAqiMeta(item.aqi);
              return (
                <div
                  key={item.id}
                  className="relative rounded-xl border border-slate-800 bg-slate-950/70 p-4"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleCompare(item)}
                    className="absolute right-3 top-3 rounded-lg p-1 text-slate-500 hover:bg-slate-800 hover:text-white"
                    aria-label={`Remove ${item.district}`}
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>

                  <p className="text-sm font-semibold text-white">{item.district}</p>
                  <p className="text-xs text-slate-400">{item.name}</p>

                  <div className="mt-3 flex items-center gap-2">
                    <span
                      className="rounded-lg px-2.5 py-1 text-sm font-bold text-slate-950"
                      style={{ backgroundColor: meta.color }}
                    >
                      AQI {item.aqi}
                    </span>
                    <span className={cn("text-xs font-medium", meta.textClass)}>
                      {meta.category}
                    </span>
                  </div>

                  <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-800/80 pt-3 text-xs">
                    <div>
                      <p className="text-slate-500">PM2.5</p>
                      <p className="font-semibold text-slate-200">{item.pm25} µg/m³</p>
                    </div>
                    <div>
                      <p className="text-slate-500">NO₂</p>
                      <p className="font-semibold text-slate-200">{item.no2} µg/m³</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Wind</p>
                      <p className="inline-flex items-center gap-0.5 font-semibold text-slate-200">
                        <ArrowUpRight className="h-3 w-3 text-sky-400" />
                        {item.windSpeed} km/h
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
