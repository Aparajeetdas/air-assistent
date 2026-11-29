"use client";

import { useState, useEffect } from "react";
import { Bell, HeartPulse, Check, Loader2, ShieldAlert } from "lucide-react";
import { getAqiMeta } from "@/lib/aqi-utils";
import { useAeroPulse } from "@/components/AeroPulseProvider";
import { cn } from "@/lib/utils";

const SENSITIVITY_OPTIONS = [
  {
    id: "Asthma / Respiratory",
    description: "Tighter PM2.5 and Ozone advisory thresholds for airway sensitivity.",
  },
  {
    id: "Outdoor Athlete",
    description: "High-ventilation cardio guidance and cleanest-hour workout windows.",
  },
  {
    id: "Children / Elderly",
    description: "Protective recommendations for developing lungs and older adults.",
  },
  {
    id: "Heart Condition",
    description: "Cardiovascular exposure alerts for elevated fine particulate matter.",
  },
];

const PREFS_STORAGE_KEY = "aeropulse_preferences";

export default function SettingsPage() {
  const [sensitivities, setSensitivities] = useState<string[]>(["Outdoor Athlete"]);
  const [aqiThreshold, setAqiThreshold] = useState<number>(120);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);
  const { updateHealthProfile } = useAeroPulse();

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch("/api/preferences");
        if (res.ok) {
          const data = await res.json();
          if (data.storage === "memory") {
            const localRaw = window.localStorage.getItem(PREFS_STORAGE_KEY);
            if (localRaw) {
              const localPref = JSON.parse(localRaw);
              setSensitivities(localPref.sensitivities ?? []);
              setAqiThreshold(localPref.aqiThreshold ?? 120);
              setNotificationsEnabled(Boolean(localPref.notificationsEnabled ?? true));
              return;
            }
          }
          if (data.preference) {
            setSensitivities(data.preference.sensitivities ?? []);
            setAqiThreshold(data.preference.aqiThreshold ?? 120);
            setNotificationsEnabled(Boolean(data.preference.notificationsEnabled ?? true));
          }
        }
      } catch {
        const localRaw = window.localStorage.getItem(PREFS_STORAGE_KEY);
        if (localRaw) {
          const localPref = JSON.parse(localRaw);
          setSensitivities(localPref.sensitivities ?? []);
          setAqiThreshold(localPref.aqiThreshold ?? 120);
          setNotificationsEnabled(Boolean(localPref.notificationsEnabled ?? true));
        }
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  function toggleSensitivity(tag: string) {
    setSensitivities((prev) =>
      prev.includes(tag) ? prev.filter((item) => item !== tag) : [...prev, tag]
    );
  }

  async function handleSave() {
    setSaving(true);
    setSavedBanner(false);
    const payload = {
      aqiThreshold,
      sensitivities,
      notificationsEnabled,
    };
    try {
      window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(payload));
      const res = await fetch("/api/preferences", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        updateHealthProfile(sensitivities, aqiThreshold);
        setSavedBanner(true);
        setTimeout(() => setSavedBanner(false), 3000);
      }
    } finally {
      setSaving(false);
    }
  }

  const thresholdMeta = getAqiMeta(aqiThreshold);

  return (
    <div className="mx-auto max-w-3xl space-y-6 pb-12">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">
          Health Profile & Smart Alerts
        </h1>
        <p className="mt-1 text-xs text-slate-400 sm:text-sm">
          Personalize your respiratory sensitivity tags and custom AQI alert threshold.
        </p>
      </div>

      {loading ? (
        <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/50" />
      ) : (
        <>
          {/* Sensitivity Tags */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <div className="flex items-center gap-2">
              <HeartPulse className="h-5 w-5 text-sky-400" />
              <h2 className="text-base font-semibold text-white">
                Sensitivity Profile
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Your selected tags are automatically injected into the AeroPulse AI Assistant.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SENSITIVITY_OPTIONS.map((option) => {
                const active = sensitivities.includes(option.id);
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleSensitivity(option.id)}
                    className={cn(
                      "flex flex-col items-start rounded-xl border p-4 text-left transition-all",
                      active
                        ? "border-sky-500/60 bg-sky-500/10"
                        : "border-slate-800 bg-slate-950/60 hover:border-slate-700"
                    )}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="text-sm font-semibold text-white">
                        {option.id}
                      </span>
                      <span
                        className={cn(
                          "flex h-5 w-5 items-center justify-center rounded-md border",
                          active
                            ? "border-sky-400 bg-sky-500 text-slate-950"
                            : "border-slate-700 bg-slate-900"
                        )}
                      >
                        {active && <Check className="h-3.5 w-3.5" />}
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">
                      {option.description}
                    </p>
                  </button>
                );
              })}
            </div>
          </section>

          {/* AQI Threshold Slider */}
          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldAlert className="h-5 w-5 text-amber-400" />
                <h2 className="text-base font-semibold text-white">
                  Custom AQI Alert Threshold
                </h2>
              </div>

              <span
                className={cn(
                  "rounded-full border px-3 py-1 text-xs font-semibold",
                  thresholdMeta.bgClass,
                  thresholdMeta.textClass,
                  thresholdMeta.borderClass
                )}
              >
                AQI {aqiThreshold} · {thresholdMeta.category}
              </span>
            </div>

            <div className="mt-5">
              <input
                type="range"
                aria-label="Custom AQI alert threshold"
                aria-valuemin={25}
                aria-valuemax={300}
                aria-valuenow={aqiThreshold}
                aria-valuetext={`AQI ${aqiThreshold}, ${thresholdMeta.category}`}
                min={25}
                max={300}
                step={5}
                value={aqiThreshold}
                onChange={(e) => setAqiThreshold(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-800 accent-sky-400"
              />
              <div className="mt-2 flex justify-between text-[11px] text-slate-400">
                <span>25 (Strict)</span>
                <span>100 (Moderate)</span>
                <span>150 (Sensitive)</span>
                <span>300 (Hazardous)</span>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <div className="flex items-center gap-3">
                <Bell className="h-4 w-4 text-sky-400" />
                <div>
                  <p className="text-sm font-medium text-white">
                    Enable Dashboard Alert Banner
                  </p>
                  <p className="text-xs text-slate-400">
                    Highlight warnings when local AQI exceeds {aqiThreshold}.
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-label="Enable Dashboard Alert Banner"
                aria-checked={notificationsEnabled}
                onClick={() => setNotificationsEnabled((v) => !v)}
                className={cn(
                  "relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors",
                  notificationsEnabled ? "bg-sky-500" : "bg-slate-700"
                )}
              >
                <span
                  className={cn(
                    "pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition",
                    notificationsEnabled ? "translate-x-5" : "translate-x-0"
                  )}
                />
              </button>
            </div>
          </section>

          <div className="flex items-center justify-between">
            <div>
              {savedBanner && (
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <Check className="h-4 w-4" />
                  Preferences saved successfully
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              Save Profile
            </button>
          </div>
        </>
      )}
    </div>
  );
}
