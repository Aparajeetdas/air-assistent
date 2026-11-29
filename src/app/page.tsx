"use client";

import { useState, useEffect, useCallback } from "react";
import { Bookmark, BookmarkCheck, Trash2, RefreshCw, AlertCircle, MapPin } from "lucide-react";
import { AqiGauge } from "@/components/AqiGauge";
import { PollutantGrid } from "@/components/PollutantGrid";
import { ForecastChart } from "@/components/ForecastChart";
import { LocationSearch } from "@/components/LocationSearch";
import { useAeroPulse } from "@/components/AeroPulseProvider";
import { findCleanestWindow, getAqiMeta } from "@/lib/aqi-utils";
import type { AirQualitySnapshot } from "@/lib/weather-client";
import { cn } from "@/lib/utils";

interface SavedLocationItem {
  id: string;
  name: string;
  city: string;
  country?: string | null;
  latitude: number;
  longitude: number;
  isPrimary: boolean;
}

interface AlertPref {
  aqiThreshold: number;
  sensitivities: string[];
  notificationsEnabled: boolean;
}

export default function DashboardPage() {
  const [snapshot, setSnapshot] = useState<AirQualitySnapshot | null>(null);
  const [savedLocations, setSavedLocations] = useState<SavedLocationItem[]>([]);
  const [preference, setPreference] = useState<AlertPref>({
    aqiThreshold: 120,
    sensitivities: ["Outdoor Athlete"],
    notificationsEnabled: true,
  });
  const [loading, setLoading] = useState(true);
  const [savingLoc, setSavingLoc] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const { updateLocationContext, updateHealthProfile } = useAeroPulse();

  const loadAirQuality = useCallback(
    async (loc: {
      latitude: number;
      longitude: number;
      name?: string;
      city?: string;
      country?: string;
    }) => {
      setLoading(true);
      setErrorMsg(null);
      try {
        const params = new URLSearchParams({
          lat: String(loc.latitude),
          lon: String(loc.longitude),
        });
        if (loc.name) params.set("name", loc.name);
        if (loc.city) params.set("city", loc.city);
        if (loc.country) params.set("country", loc.country);

        const res = await fetch(`/api/aqi?${params.toString()}`);
        if (!res.ok) {
          throw new Error(`API returned ${res.status}`);
        }
        const data: AirQualitySnapshot = await res.json();
        setSnapshot(data);
        if (data.source === "fallback") {
          setErrorMsg(
            "Open-Meteo live telemetry is temporarily unreachable. Showing estimated air quality data."
          );
        }
        const best = findCleanestWindow(data.hourly);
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
      } catch {
        setErrorMsg(
          "Unable to fetch air quality data from Open-Meteo. Please check your connection and retry."
        );
      } finally {
        setLoading(false);
      }
    },
    [updateLocationContext]
  );

  const loadSavedAndPrefs = useCallback(async () => {
    const [locRes, prefRes] = await Promise.all([
      fetch("/api/locations"),
      fetch("/api/preferences"),
    ]);

    let initialLoc: {
      latitude: number;
      longitude: number;
      name?: string;
      city?: string;
      country?: string;
    } = {
      latitude: 37.7749,
      longitude: -122.4194,
      name: "San Francisco",
      city: "San Francisco",
      country: "United States",
    };

    if (locRes.ok) {
      const locData = await locRes.json();
      let list: SavedLocationItem[] = locData.locations ?? [];
      if (locData.storage === "memory") {
        const localRaw = window.localStorage.getItem("aeropulse_saved_locations");
        if (localRaw) {
          try {
            list = JSON.parse(localRaw);
          } catch {
            // Keep server default
          }
        }
      }
      setSavedLocations(list);
      const primary = list.find((l) => l.isPrimary) ?? list[0];
      if (primary) {
        initialLoc = {
          latitude: primary.latitude,
          longitude: primary.longitude,
          name: primary.name,
          city: primary.city,
          country: primary.country ?? undefined,
        };
      }
    }

    if (prefRes.ok) {
      const prefData = await prefRes.json();
      let activePref = prefData.preference;
      if (prefData.storage === "memory") {
        const localRaw = window.localStorage.getItem("aeropulse_preferences");
        if (localRaw) {
          try {
            activePref = JSON.parse(localRaw);
          } catch {
            // Keep server default
          }
        }
      }
      if (activePref) {
        setPreference(activePref);
        updateHealthProfile(
          activePref.sensitivities ?? [],
          activePref.aqiThreshold ?? 120
        );
      }
    }

    await loadAirQuality(initialLoc);
  }, [loadAirQuality, updateHealthProfile]);

  useEffect(() => {
    loadSavedAndPrefs();
  }, [loadSavedAndPrefs]);

  const isCurrentSaved = snapshot
    ? savedLocations.some(
        (l) =>
          Math.abs(l.latitude - snapshot.location.latitude) < 0.02 &&
          Math.abs(l.longitude - snapshot.location.longitude) < 0.02
      )
    : false;

  async function handleSaveCurrent() {
    if (!snapshot || savingLoc) return;
    setSavingLoc(true);
    try {
      const res = await fetch("/api/locations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: snapshot.location.name,
          city: snapshot.location.city,
          country: snapshot.location.country,
          latitude: snapshot.location.latitude,
          longitude: snapshot.location.longitude,
          isPrimary: false,
        }),
      });
      if (res.ok) {
        const created = await res.json();
        if (created.storage === "memory" && created.location) {
          setSavedLocations((prev) => {
            const next = [created.location, ...prev.filter((l) => l.id !== created.location.id)];
            window.localStorage.setItem("aeropulse_saved_locations", JSON.stringify(next));
            return next;
          });
        } else {
          const refreshed = await fetch("/api/locations");
          if (refreshed.ok) {
            const data = await refreshed.json();
            setSavedLocations(data.locations ?? []);
          }
        }
      }
    } finally {
      setSavingLoc(false);
    }
  }

  async function handleDeleteLocation(id: string) {
    const res = await fetch(`/api/locations?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (res.ok) {
      setSavedLocations((prev) => {
        const next = prev.filter((l) => l.id !== id);
        window.localStorage.setItem("aeropulse_saved_locations", JSON.stringify(next));
        return next;
      });
    }
  }

  const activeAqiMeta = snapshot ? getAqiMeta(snapshot.current.aqi) : null;
  const alertTriggered =
    snapshot &&
    preference.notificationsEnabled &&
    snapshot.current.aqi > preference.aqiThreshold;

  return (
    <div className="relative space-y-6 pb-16">
      {/* Dynamic ambient background glow based on active AQI severity */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-[420px] opacity-25 blur-[120px] transition-colors duration-1000"
        style={{
          background: activeAqiMeta
            ? `radial-gradient(circle at 50% 0%, ${activeAqiMeta.color}, transparent 70%)`
            : "radial-gradient(circle at 50% 0%, #38bdf8, transparent 70%)",
        }}
      />
      {/* Top Toolbar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Live Urban AQI Dashboard
          </h1>
          <p className="mt-1 text-xs text-slate-400 sm:text-sm">
            Hyper-local pollutant telemetry, 24-hour forecast, and personalized health guidance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <LocationSearch
            currentLabel={snapshot?.location.name ?? "San Francisco"}
            onSelectLocation={(loc) => loadAirQuality(loc)}
          />
          {snapshot && (
            <button
              type="button"
              onClick={handleSaveCurrent}
              disabled={isCurrentSaved || savingLoc}
              className={cn(
                "flex items-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-medium transition-colors",
                isCurrentSaved
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-slate-800 bg-slate-900 text-slate-200 hover:border-sky-500/50 hover:text-sky-300"
              )}
            >
              {isCurrentSaved ? (
                <>
                  <BookmarkCheck className="h-4 w-4" />
                  Saved
                </>
              ) : (
                <>
                  <Bookmark className="h-4 w-4" />
                  Save City
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Saved Cities Quick Switcher */}
      {savedLocations.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-400">Saved Cities:</span>
          {savedLocations.map((loc) => {
            const active =
              snapshot &&
              Math.abs(loc.latitude - snapshot.location.latitude) < 0.02 &&
              Math.abs(loc.longitude - snapshot.location.longitude) < 0.02;
            return (
              <div
                key={loc.id}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs transition-colors",
                  active
                    ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                    : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700"
                )}
              >
                <button
                  type="button"
                  onClick={() =>
                    loadAirQuality({
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                      name: loc.name,
                      city: loc.city,
                      country: loc.country ?? undefined,
                    })
                  }
                  className="inline-flex items-center gap-1"
                >
                  <MapPin className="h-3 w-3" />
                  {loc.name}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteLocation(loc.id)}
                  className="ml-1 text-slate-500 hover:text-rose-400"
                  aria-label={`Remove ${loc.name}`}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Alert Banner if AQI > Threshold */}
      {alertTriggered && snapshot && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200 sm:text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-5 w-5 shrink-0 text-rose-400" />
            <span>
              <strong>Air Quality Alert:</strong> {snapshot.location.name} is at{" "}
              <strong>AQI {snapshot.current.aqi}</strong> ({getAqiMeta(snapshot.current.aqi).category}), exceeding your configured threshold of{" "}
              <strong>{preference.aqiThreshold}</strong>.
            </span>
          </div>
        </div>
      )}

      {/* Open-Meteo / Network Error Banner */}
      {errorMsg && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-200 sm:text-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>{errorMsg}</span>
          </div>
          {snapshot && (
            <button
              type="button"
              onClick={() => loadAirQuality(snapshot.location)}
              className="rounded-lg border border-amber-500/40 bg-amber-500/20 px-3 py-1 text-xs font-medium text-amber-100 hover:bg-amber-500/30"
            >
              Retry
            </button>
          )}
        </div>
      )}

      {/* Main Content */}
      {loading || !snapshot ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Gauge Skeleton */}
            <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 lg:col-span-5">
              <div className="flex justify-between">
                <div className="h-4 w-36 animate-pulse rounded bg-slate-800" />
                <div className="h-6 w-20 animate-pulse rounded bg-slate-800" />
              </div>
              <div className="mx-auto my-6 h-32 w-52 animate-pulse rounded-t-full bg-slate-800/80" />
              <div className="h-14 w-full animate-pulse rounded-xl bg-slate-800/70" />
              <div className="grid grid-cols-3 gap-2.5">
                <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
                <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
                <div className="h-16 animate-pulse rounded-xl bg-slate-800/70" />
              </div>
            </div>

            {/* Forecast Chart Skeleton */}
            <div className="space-y-4 rounded-2xl border border-slate-800/80 bg-slate-900/60 p-6 lg:col-span-7">
              <div className="flex justify-between">
                <div className="h-5 w-48 animate-pulse rounded bg-slate-800" />
                <div className="h-8 w-32 animate-pulse rounded-lg bg-slate-800" />
              </div>
              <div className="h-10 w-full animate-pulse rounded-xl bg-slate-800/70" />
              <div className="h-64 w-full animate-pulse rounded-xl bg-slate-800/60" />
            </div>
          </div>

          {/* Pollutant Grid Skeleton */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-44 animate-pulse rounded-2xl border border-slate-800/80 bg-slate-900/60 p-4"
              />
            ))}
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <AqiGauge
                aqi={snapshot.current.aqi}
                europeanAqi={snapshot.current.europeanAqi}
                dominantPollutant={snapshot.current.dominantPollutant}
                temperature={snapshot.current.temperature}
                humidity={snapshot.current.humidity}
                windSpeed={snapshot.current.windSpeed}
                windDirection={snapshot.current.windDirection}
                city={snapshot.location.name}
                updatedAt={snapshot.current.updatedAt}
                alertThreshold={preference.aqiThreshold}
              />
            </div>

            <div className="lg:col-span-7">
              <ForecastChart hourly={snapshot.hourly} />
            </div>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  Pollutant Breakdown
                </h2>
                <p className="text-xs text-slate-400">
                  Real-time concentrations compared against WHO 24-hour safe guidelines
                </p>
              </div>
              <button
                type="button"
                onClick={() => loadAirQuality(snapshot.location)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:border-slate-700 hover:text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            <PollutantGrid
              values={{
                pm25: snapshot.current.pm25,
                pm10: snapshot.current.pm10,
                o3: snapshot.current.o3,
                no2: snapshot.current.no2,
                so2: snapshot.current.so2,
                co: snapshot.current.co,
              }}
            />
          </section>
        </>
      )}
    </div>
  );
}
