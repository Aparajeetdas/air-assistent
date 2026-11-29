export type AqiCategory =
  | "Good"
  | "Moderate"
  | "Unhealthy for Sensitive Groups"
  | "Unhealthy"
  | "Very Unhealthy"
  | "Hazardous";

export interface AqiMeta {
  category: AqiCategory;
  shortLabel: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  ringClass: string;
  advice: string;
  maskAdvice: string;
}

export function getAqiMeta(aqi: number): AqiMeta {
  if (aqi <= 50) {
    return {
      category: "Good",
      shortLabel: "Good",
      color: "#10b981",
      bgClass: "bg-emerald-500/15",
      textClass: "text-emerald-400",
      borderClass: "border-emerald-500/30",
      ringClass: "ring-emerald-500/30",
      advice: "Air quality is satisfactory and poses little or no risk. Ideal for all outdoor activities.",
      maskAdvice: "No mask needed for outdoor activities.",
    };
  }
  if (aqi <= 100) {
    return {
      category: "Moderate",
      shortLabel: "Moderate",
      color: "#f59e0b",
      bgClass: "bg-amber-500/15",
      textClass: "text-amber-400",
      borderClass: "border-amber-500/30",
      ringClass: "ring-amber-500/30",
      advice: "Air quality is acceptable. Unusually sensitive individuals should consider limiting prolonged outdoor exertion.",
      maskAdvice: "Optional surgical or KN95 mask only for highly sensitive individuals.",
    };
  }
  if (aqi <= 150) {
    return {
      category: "Unhealthy for Sensitive Groups",
      shortLabel: "Sensitive",
      color: "#f97316",
      bgClass: "bg-orange-500/15",
      textClass: "text-orange-400",
      borderClass: "border-orange-500/30",
      ringClass: "ring-orange-500/30",
      advice: "Sensitive groups (asthma, children, elderly, heart conditions) may experience health effects. General public is less likely to be affected.",
      maskAdvice: "KN95 or N95 recommended for sensitive groups during prolonged outdoor exposure.",
    };
  }
  if (aqi <= 200) {
    return {
      category: "Unhealthy",
      shortLabel: "Unhealthy",
      color: "#ef4444",
      bgClass: "bg-red-500/15",
      textClass: "text-red-400",
      borderClass: "border-red-500/30",
      ringClass: "ring-red-500/30",
      advice: "Everyone may begin to experience health effects. Limit prolonged or heavy outdoor exertion.",
      maskAdvice: "Wear a well-fitted N95/KN95 respirator outdoors.",
    };
  }
  if (aqi <= 300) {
    return {
      category: "Very Unhealthy",
      shortLabel: "Very Unhealthy",
      color: "#a855f7",
      bgClass: "bg-purple-500/15",
      textClass: "text-purple-400",
      borderClass: "border-purple-500/30",
      ringClass: "ring-purple-500/30",
      advice: "Health alert: risk of health effects is increased for everyone. Avoid outdoor physical activities.",
      maskAdvice: "N95/FFP2 respirator strongly advised if going outside is unavoidable.",
    };
  }
  return {
    category: "Hazardous",
    shortLabel: "Hazardous",
    color: "#be123c",
    bgClass: "bg-rose-600/20",
    textClass: "text-rose-400",
    borderClass: "border-rose-500/40",
    ringClass: "ring-rose-500/40",
    advice: "Health warning of emergency conditions. Stay indoors with windows closed and air purifiers running.",
    maskAdvice: "Avoid going outdoors. Use sealed N95/P100 protection if emergency travel is required.",
  };
}

export interface PollutantDefinition {
  key: "pm25" | "pm10" | "o3" | "no2" | "so2" | "co";
  name: string;
  formula: string;
  unit: string;
  safeLimit: number;
  description: string;
}

export const POLLUTANT_DEFINITIONS: PollutantDefinition[] = [
  {
    key: "pm25",
    name: "Fine Particulate",
    formula: "PM2.5",
    unit: "µg/m³",
    safeLimit: 15,
    description: "Inhalable particles ≤2.5 µm that penetrate deep into lungs and bloodstream.",
  },
  {
    key: "pm10",
    name: "Coarse Particulate",
    formula: "PM10",
    unit: "µg/m³",
    safeLimit: 45,
    description: "Dust, pollen, and smoke particles ≤10 µm that irritate airways.",
  },
  {
    key: "o3",
    name: "Ground-Level Ozone",
    formula: "O₃",
    unit: "µg/m³",
    safeLimit: 100,
    description: "Formed by sunlight reacting with vehicle and industrial emissions.",
  },
  {
    key: "no2",
    name: "Nitrogen Dioxide",
    formula: "NO₂",
    unit: "µg/m³",
    safeLimit: 25,
    description: "Traffic-related gas that inflames airway linings and worsens asthma.",
  },
  {
    key: "so2",
    name: "Sulfur Dioxide",
    formula: "SO₂",
    unit: "µg/m³",
    safeLimit: 40,
    description: "Fossil-fuel combustion byproduct causing rapid bronchial irritation.",
  },
  {
    key: "co",
    name: "Carbon Monoxide",
    formula: "CO",
    unit: "µg/m³",
    safeLimit: 4000,
    description: "Colorless traffic emission reducing oxygen delivery in the blood.",
  },
];

export interface HourlyPoint {
  time: string;
  label: string;
  aqi: number;
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
}

export function findCleanestWindow(hourly: HourlyPoint[]): {
  bestHour: HourlyPoint | null;
  windowLabel: string;
} {
  if (!hourly.length) {
    return { bestHour: null, windowLabel: "Unavailable" };
  }
  let bestIdx = 0;
  for (let i = 1; i < hourly.length; i++) {
    if (hourly[i].aqi < hourly[bestIdx].aqi) {
      bestIdx = i;
    }
  }
  const best = hourly[bestIdx];
  const next = hourly[Math.min(bestIdx + 2, hourly.length - 1)];
  return {
    bestHour: best,
    windowLabel: `${best.label} – ${next.label}`,
  };
}

export function formatWindDirection(degrees: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const idx = Math.round(((degrees % 360) / 45)) % 8;
  return dirs[idx];
}

export function buildLocalAdvisory(params: {
  question: string;
  city: string;
  aqi: number;
  pm25: number;
  temperature: number;
  windSpeed: number;
  sensitivities: string[];
  cleanestWindow: string;
}): string {
  const { question, city, aqi, pm25, temperature, windSpeed, sensitivities, cleanestWindow } = params;
  const meta = getAqiMeta(aqi);
  const q = question.toLowerCase();
  const hasSensitiveProfile = sensitivities.length > 0;
  const effectiveThreshold = hasSensitiveProfile ? 100 : 150;

  if (q.includes("run") || q.includes("exercise") || q.includes("workout") || q.includes("jog")) {
    if (aqi <= 50) {
      return `Yes, it's great for a run in **${city}** right now! The current AQI is **${aqi} (${meta.category})** with PM2.5 at **${pm25.toFixed(1)} µg/m³** and ${temperature.toFixed(0)}°C. Enjoy your workout.`;
    }
    if (aqi <= effectiveThreshold) {
      return `Use moderate caution for outdoor running in **${city}** (AQI **${aqi}**, PM2.5 **${pm25.toFixed(1)} µg/m³**). ${
        hasSensitiveProfile
          ? `Given your health profile (${sensitivities.join(", ")}), consider a lighter pace or waiting for the cleanest window (**${cleanestWindow}**).`
          : `Most runners will be fine, though the cleanest window today is **${cleanestWindow}**.`
      }`;
    }
    return `Outdoor running is **not recommended** right now in **${city}** (AQI **${aqi} – ${meta.category}**, PM2.5 **${pm25.toFixed(1)} µg/m³**). Consider an indoor treadmill session, or wait until **${cleanestWindow}** when air quality is forecast to improve.`;
  }

  if (q.includes("window") || q.includes("ventilat") || q.includes("cleanest")) {
    return `In **${city}**, the cleanest forecast window over the next 24 hours is **${cleanestWindow}**. Right now AQI is **${aqi} (${meta.category})** with winds at **${windSpeed.toFixed(1)} km/h**. ${
      aqi > 100
        ? "Keep windows closed until the cleaner window arrives and run indoor air filtration if available."
        : "Air quality is currently acceptable for natural cross-ventilation."
    }`;
  }

  if (q.includes("mask") || q.includes("n95") || q.includes("kn95")) {
    return `For **${city}**'s current PM2.5 of **${pm25.toFixed(1)} µg/m³** (AQI **${aqi}**): ${meta.maskAdvice}${
      hasSensitiveProfile ? ` Because you have ${sensitivities.join(", ")} in your profile, err on the side of wearing a fitted KN95/N95 when AQI exceeds 100.` : ""
    }`;
  }

  return `**${city}** currently has an AQI of **${aqi} (${meta.category})** with PM2.5 at **${pm25.toFixed(1)} µg/m³**, temperature **${temperature.toFixed(1)}°C**, and wind **${windSpeed.toFixed(1)} km/h**.\n\n- **Health Guidance:** ${meta.advice}\n- **Mask Advice:** ${meta.maskAdvice}\n- **Cleanest 24h Window:** ${cleanestWindow}${
    hasSensitiveProfile ? `\n- **Your Profile (${sensitivities.join(", ")}):** Monitor symptoms closely if AQI rises above 100.` : ""
  }`;
}
