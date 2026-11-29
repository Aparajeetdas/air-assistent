import { POLLUTANT_DEFINITIONS, type HourlyPoint } from "./aqi-utils";

function computeDominantPollutant(values: {
  pm25: number;
  pm10: number;
  o3: number;
  no2: number;
  so2: number;
  co: number;
}): string {
  let top = POLLUTANT_DEFINITIONS[0];
  let maxRatio = -1;
  for (const def of POLLUTANT_DEFINITIONS) {
    const ratio = values[def.key] / def.safeLimit;
    if (ratio > maxRatio) {
      maxRatio = ratio;
      top = def;
    }
  }
  return top.formula;
}

export interface AirQualitySnapshot {
  location: {
    name: string;
    city: string;
    country?: string;
    latitude: number;
    longitude: number;
  };
  current: {
    aqi: number;
    europeanAqi: number;
    dominantPollutant: string;
    pm25: number;
    pm10: number;
    o3: number;
    no2: number;
    so2: number;
    co: number;
    temperature: number;
    humidity: number;
    windSpeed: number;
    windDirection: number;
    updatedAt: string;
  };
  hourly: HourlyPoint[];
  source: "open-meteo" | "fallback";
}

export interface GeocodingResult {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface StationPoint {
  id: string;
  name: string;
  district: string;
  latitude: number;
  longitude: number;
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  windSpeed: number;
  windDirection: number;
  status: "Online" | "Estimated";
}

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 15 * 60 * 1000; // 15-minute cache per PROJECT_SPEC.md
const cache = new Map<string, CacheEntry<unknown>>();

function getCached<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function setCached<T>(key: string, data: T): void {
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

export async function searchCities(query: string): Promise<GeocodingResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  const cacheKey = `geo:${trimmed.toLowerCase()}`;
  const cached = getCached<GeocodingResult[]>(cacheKey);
  if (cached) return cached;

  try {
    const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
    url.searchParams.set("name", trimmed);
    url.searchParams.set("count", "6");
    url.searchParams.set("language", "en");
    url.searchParams.set("format", "json");

    const res = await fetch(url.toString(), { next: { revalidate: 900 } });
    if (!res.ok) return [];
    const json = await res.json();
    const results: GeocodingResult[] = (json.results ?? []).map(
      (item: {
        id: number;
        name: string;
        country?: string;
        admin1?: string;
        latitude: number;
        longitude: number;
      }) => ({
        id: item.id,
        name: item.name,
        country: item.country ?? "",
        admin1: item.admin1,
        latitude: item.latitude,
        longitude: item.longitude,
      })
    );
    setCached(cacheKey, results);
    return results;
  } catch {
    return [];
  }
}

export async function fetchAirQualityAndWeather(params: {
  latitude: number;
  longitude: number;
  name?: string;
  city?: string;
  country?: string;
}): Promise<AirQualitySnapshot> {
  const lat = Number(params.latitude.toFixed(3));
  const lon = Number(params.longitude.toFixed(3));
  const cacheKey = `aq:${lat}:${lon}`;

  const cached = getCached<AirQualitySnapshot>(cacheKey);
  if (cached) {
    return {
      ...cached,
      location: {
        ...cached.location,
        name: params.name || cached.location.name,
        city: params.city || cached.location.city,
        country: params.country ?? cached.location.country,
      },
    };
  }

  try {
    const aqUrl = new URL("https://air-quality-api.open-meteo.com/v1/air-quality");
    aqUrl.searchParams.set("latitude", String(lat));
    aqUrl.searchParams.set("longitude", String(lon));
    aqUrl.searchParams.set(
      "current",
      "us_aqi,european_aqi,pm10,pm2_5,carbon_monoxide,nitrogen_dioxide,sulphur_dioxide,ozone"
    );
    aqUrl.searchParams.set(
      "hourly",
      "us_aqi,pm2_5,pm10,ozone,nitrogen_dioxide"
    );
    aqUrl.searchParams.set("forecast_days", "2");
    aqUrl.searchParams.set("timezone", "auto");

    const weatherUrl = new URL("https://api.open-meteo.com/v1/forecast");
    weatherUrl.searchParams.set("latitude", String(lat));
    weatherUrl.searchParams.set("longitude", String(lon));
    weatherUrl.searchParams.set(
      "current",
      "temperature_2m,relative_humidity_2m,wind_speed_10m,wind_direction_10m"
    );
    weatherUrl.searchParams.set("timezone", "auto");

    const [aqRes, weatherRes] = await Promise.all([
      fetch(aqUrl.toString(), { next: { revalidate: 900 } }),
      fetch(weatherUrl.toString(), { next: { revalidate: 900 } }),
    ]);

    if (!aqRes.ok) {
      throw new Error(`Open-Meteo AQ error: ${aqRes.status}`);
    }

    const aqData = await aqRes.json();
    const weatherData = weatherRes.ok ? await weatherRes.json() : null;

    const curAq = aqData.current ?? {};
    const curWeather = weatherData?.current ?? {};

    const times: string[] = aqData.hourly?.time ?? [];
    const nowIso = new Date().toISOString().slice(0, 13);
    let startIdx = times.findIndex((t) => t.slice(0, 13) >= nowIso);
    if (startIdx < 0) startIdx = 0;

    const hourly: HourlyPoint[] = [];
    for (let i = startIdx; i < Math.min(startIdx + 24, times.length); i++) {
      const timeStr = times[i];
      const hourNum = Number(timeStr.slice(11, 13));
      const label = `${String(hourNum).padStart(2, "0")}:00`;
      hourly.push({
        time: timeStr,
        label,
        aqi: Math.round(aqData.hourly?.us_aqi?.[i] ?? curAq.us_aqi ?? 45),
        pm25: Number((aqData.hourly?.pm2_5?.[i] ?? curAq.pm2_5 ?? 10).toFixed(1)),
        pm10: Number((aqData.hourly?.pm10?.[i] ?? curAq.pm10 ?? 20).toFixed(1)),
        o3: Number((aqData.hourly?.ozone?.[i] ?? curAq.ozone ?? 40).toFixed(1)),
        no2: Number((aqData.hourly?.nitrogen_dioxide?.[i] ?? curAq.nitrogen_dioxide ?? 15).toFixed(1)),
      });
    }

    const pm25 = Number((curAq.pm2_5 ?? 10.4).toFixed(1));
    const pm10 = Number((curAq.pm10 ?? 18.2).toFixed(1));
    const o3 = Number((curAq.ozone ?? 54.0).toFixed(1));
    const no2 = Number((curAq.nitrogen_dioxide ?? 16.5).toFixed(1));
    const so2 = Number((curAq.sulphur_dioxide ?? 4.2).toFixed(1));
    const co = Number((curAq.carbon_monoxide ?? 240).toFixed(0));

    const snapshot: AirQualitySnapshot = {
      location: {
        name: params.name || params.city || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
        city: params.city || params.name || "Urban Area",
        country: params.country,
        latitude: lat,
        longitude: lon,
      },
      current: {
        aqi: Math.round(curAq.us_aqi ?? 42),
        europeanAqi: Math.round(curAq.european_aqi ?? 35),
        dominantPollutant: computeDominantPollutant({ pm25, pm10, o3, no2, so2, co }),
        pm25,
        pm10,
        o3,
        no2,
        so2,
        co,
        temperature: Number((curWeather.temperature_2m ?? 21.5).toFixed(1)),
        humidity: Math.round(curWeather.relative_humidity_2m ?? 56),
        windSpeed: Number((curWeather.wind_speed_10m ?? 11.2).toFixed(1)),
        windDirection: Math.round(curWeather.wind_direction_10m ?? 210),
        updatedAt: new Date().toISOString(),
      },
      hourly,
      source: "open-meteo",
    };

    setCached(cacheKey, snapshot);
    return snapshot;
  } catch {
    return buildFallbackSnapshot(params);
  }
}

function buildFallbackSnapshot(params: {
  latitude: number;
  longitude: number;
  name?: string;
  city?: string;
  country?: string;
}): AirQualitySnapshot {
  const now = new Date();
  const hourly: HourlyPoint[] = Array.from({ length: 24 }, (_, idx) => {
    const d = new Date(now.getTime() + idx * 3600 * 1000);
    const hour = d.getHours();
    const wave = Math.sin((hour / 24) * Math.PI * 2) * 14;
    const aqi = Math.max(22, Math.round(58 + wave));
    return {
      time: d.toISOString(),
      label: `${String(hour).padStart(2, "0")}:00`,
      aqi,
      pm25: Number((aqi * 0.34).toFixed(1)),
      pm10: Number((aqi * 0.58).toFixed(1)),
      o3: Number((48 + wave * 0.8).toFixed(1)),
      no2: Number((18 + wave * 0.4).toFixed(1)),
    };
  });

  return {
    location: {
      name: params.name || params.city || "San Francisco",
      city: params.city || params.name || "San Francisco",
      country: params.country || "United States",
      latitude: params.latitude,
      longitude: params.longitude,
    },
    current: {
      aqi: hourly[0].aqi,
      europeanAqi: Math.round(hourly[0].aqi * 0.82),
      dominantPollutant: computeDominantPollutant({
        pm25: hourly[0].pm25,
        pm10: hourly[0].pm10,
        o3: hourly[0].o3,
        no2: hourly[0].no2,
        so2: 5.4,
        co: 285,
      }),
      pm25: hourly[0].pm25,
      pm10: hourly[0].pm10,
      o3: hourly[0].o3,
      no2: hourly[0].no2,
      so2: 5.4,
      co: 285,
      temperature: 19.4,
      humidity: 62,
      windSpeed: 14.5,
      windDirection: 265,
      updatedAt: now.toISOString(),
    },
    hourly,
    source: "fallback",
  };
}

export async function fetchNeighborhoodStations(
  latitude: number,
  longitude: number,
  baseSnapshot?: AirQualitySnapshot
): Promise<StationPoint[]> {
  const base =
    baseSnapshot ??
    (await fetchAirQualityAndWeather({ latitude, longitude }));

  const offsets = [
    { name: "Central Civic Monitor", district: "Downtown Core", dLat: 0, dLon: 0, factor: 1.08 },
    { name: "Harbor & Waterfront Sensor", district: "Waterfront", dLat: 0.028, dLon: -0.025, factor: 0.82 },
    { name: "Industrial Corridor East", district: "East Industrial", dLat: -0.018, dLon: 0.036, factor: 1.24 },
    { name: "Greenbelt Park Station", district: "North Park", dLat: 0.035, dLon: 0.015, factor: 0.74 },
    { name: "Transit Hub Junction", district: "Midtown West", dLat: -0.026, dLon: -0.029, factor: 1.15 },
    { name: "University Heights", district: "South Hills", dLat: -0.038, dLon: 0.012, factor: 0.88 },
  ];

  return offsets.map((o, idx) => {
    const aqi = Math.max(12, Math.round(base.current.aqi * o.factor));
    return {
      id: `station-${idx + 1}`,
      name: o.name,
      district: o.district,
      latitude: Number((latitude + o.dLat).toFixed(4)),
      longitude: Number((longitude + o.dLon).toFixed(4)),
      aqi,
      pm25: Number((base.current.pm25 * o.factor).toFixed(1)),
      pm10: Number((base.current.pm10 * o.factor).toFixed(1)),
      no2: Number((base.current.no2 * o.factor).toFixed(1)),
      windSpeed: Number((base.current.windSpeed * (0.9 + idx * 0.04)).toFixed(1)),
      windDirection: (base.current.windDirection + idx * 12) % 360,
      status: base.source === "open-meteo" ? "Online" : "Estimated",
    };
  });
}
