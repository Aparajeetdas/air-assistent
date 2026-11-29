"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";
import { AiAssistant, type AssistantContext } from "@/components/AiAssistant";
import { findCleanestWindow } from "@/lib/aqi-utils";

interface AeroPulseContextValue {
  assistantContext: AssistantContext;
  updateLocationContext: (partial: Partial<AssistantContext>) => void;
  updateHealthProfile: (sensitivities: string[], aqiThreshold: number) => void;
}

const DEFAULT_CONTEXT: AssistantContext = {
  city: "San Francisco",
  aqi: 42,
  pm25: 10.4,
  pm10: 18.2,
  o3: 54.0,
  no2: 16.5,
  temperature: 21.5,
  windSpeed: 11.2,
  cleanestWindow: "05:00 – 07:00",
  sensitivities: ["Outdoor Athlete"],
  aqiThreshold: 120,
};

const AeroPulseContext = createContext<AeroPulseContextValue>({
  assistantContext: DEFAULT_CONTEXT,
  updateLocationContext: () => {},
  updateHealthProfile: () => {},
});

export function useAeroPulse() {
  return useContext(AeroPulseContext);
}

export function AeroPulseProvider({ children }: { children: ReactNode }) {
  const [assistantContext, setAssistantContext] =
    useState<AssistantContext>(DEFAULT_CONTEXT);

  useEffect(() => {
    let active = true;
    async function hydrateDefaults() {
      try {
        const [aqiRes, prefRes] = await Promise.all([
          fetch("/api/aqi"),
          fetch("/api/preferences"),
        ]);

        const updates: Partial<AssistantContext> = {};
        if (aqiRes.ok) {
          const snap = await aqiRes.json();
          if (snap?.current && snap?.location) {
            const cleanest = findCleanestWindow(snap.hourly ?? []);
            updates.city = snap.location.name;
            updates.aqi = snap.current.aqi;
            updates.pm25 = snap.current.pm25;
            updates.pm10 = snap.current.pm10;
            updates.o3 = snap.current.o3;
            updates.no2 = snap.current.no2;
            updates.temperature = snap.current.temperature;
            updates.windSpeed = snap.current.windSpeed;
            updates.cleanestWindow = cleanest.windowLabel;
          }
        }
        if (prefRes.ok) {
          const prefData = await prefRes.json();
          let activePref = prefData?.preference;
          if (prefData?.storage === "memory") {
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
            updates.sensitivities = activePref.sensitivities ?? [];
            updates.aqiThreshold = activePref.aqiThreshold ?? 120;
          }
        }
        if (active && Object.keys(updates).length > 0) {
          setAssistantContext((prev) => ({ ...prev, ...updates }));
        }
      } catch {
        // Keep default context if offline
      }
    }
    hydrateDefaults();
    return () => {
      active = false;
    };
  }, []);

  const updateLocationContext = useCallback(
    (partial: Partial<AssistantContext>) => {
      setAssistantContext((prev) => ({ ...prev, ...partial }));
    },
    []
  );

  const updateHealthProfile = useCallback(
    (sensitivities: string[], aqiThreshold: number) => {
      setAssistantContext((prev) => ({
        ...prev,
        sensitivities,
        aqiThreshold,
      }));
    },
    []
  );

  return (
    <AeroPulseContext.Provider
      value={{ assistantContext, updateLocationContext, updateHealthProfile }}
    >
      {children}
      <AiAssistant context={assistantContext} />
    </AeroPulseContext.Provider>
  );
}
