import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";
import {
  getAqiMeta,
  findCleanestWindow,
  formatWindDirection,
  POLLUTANT_DEFINITIONS,
} from "@/lib/aqi-utils";
import { GET } from "@/app/api/aqi/route";

describe("aqi-utils", () => {
  it("maps all 6 US AQI categories and colors accurately", () => {
    expect(getAqiMeta(0)).toMatchObject({ category: "Good", color: "#10b981" });
    expect(getAqiMeta(50)).toMatchObject({ category: "Good", color: "#10b981" });

    expect(getAqiMeta(51)).toMatchObject({ category: "Moderate", color: "#f59e0b" });
    expect(getAqiMeta(100)).toMatchObject({ category: "Moderate", color: "#f59e0b" });

    expect(getAqiMeta(101)).toMatchObject({
      category: "Unhealthy for Sensitive Groups",
      color: "#f97316",
    });
    expect(getAqiMeta(150)).toMatchObject({
      category: "Unhealthy for Sensitive Groups",
      color: "#f97316",
    });

    expect(getAqiMeta(151)).toMatchObject({ category: "Unhealthy", color: "#ef4444" });
    expect(getAqiMeta(200)).toMatchObject({ category: "Unhealthy", color: "#ef4444" });

    expect(getAqiMeta(201)).toMatchObject({ category: "Very Unhealthy", color: "#a855f7" });
    expect(getAqiMeta(300)).toMatchObject({ category: "Very Unhealthy", color: "#a855f7" });

    expect(getAqiMeta(301)).toMatchObject({ category: "Hazardous", color: "#be123c" });
    expect(getAqiMeta(500)).toMatchObject({ category: "Hazardous", color: "#be123c" });
  });

  it("defines all 6 core pollutants", () => {
    const keys = POLLUTANT_DEFINITIONS.map((p) => p.key);
    expect(keys).toEqual(["pm25", "pm10", "o3", "no2", "so2", "co"]);
  });

  it("finds the cleanest window from hourly forecast data", () => {
    const result = findCleanestWindow([
      { time: "2026-01-01T00:00", label: "00:00", aqi: 75, pm25: 20, pm10: 30, o3: 40, no2: 15 },
      { time: "2026-01-01T01:00", label: "01:00", aqi: 34, pm25: 8, pm10: 15, o3: 32, no2: 10 },
      { time: "2026-01-01T02:00", label: "02:00", aqi: 42, pm25: 10, pm10: 18, o3: 35, no2: 12 },
      { time: "2026-01-01T03:00", label: "03:00", aqi: 55, pm25: 14, pm10: 22, o3: 38, no2: 14 },
    ]);

    expect(result.bestHour?.label).toBe("01:00");
    expect(result.windowLabel).toBe("01:00 – 03:00");
  });

  it("formats wind direction degrees to cardinal labels", () => {
    expect(formatWindDirection(0)).toBe("N");
    expect(formatWindDirection(90)).toBe("E");
    expect(formatWindDirection(180)).toBe("S");
    expect(formatWindDirection(270)).toBe("W");
  });
});

describe("/api/aqi normalization", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("returns 400 for invalid coordinates", async () => {
    const req = new NextRequest("http://localhost:3000/api/aqi?lat=abc&lon=10");
    const res = await GET(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toBe("Invalid latitude or longitude");
  });

  it("normalizes Open-Meteo current AQI, dominant pollutant, 6 pollutants, and 24h forecast", async () => {
    const now = new Date();
    const hourlyTimes = Array.from({ length: 30 }, (_, idx) => {
      const d = new Date(now.getTime() + idx * 3600 * 1000);
      return d.toISOString().slice(0, 16);
    });

    globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes("air-quality-api.open-meteo.com")) {
        return new Response(
          JSON.stringify({
            current: {
              us_aqi: 88,
              european_aqi: 64,
              pm2_5: 32.4,
              pm10: 41.2,
              ozone: 61.5,
              nitrogen_dioxide: 19.8,
              sulphur_dioxide: 6.1,
              carbon_monoxide: 310,
            },
            hourly: {
              time: hourlyTimes,
              us_aqi: hourlyTimes.map((_, i) => 60 + i),
              pm2_5: hourlyTimes.map(() => 18.5),
              pm10: hourlyTimes.map(() => 28.0),
              ozone: hourlyTimes.map(() => 48.0),
              nitrogen_dioxide: hourlyTimes.map(() => 14.0),
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      return new Response(
        JSON.stringify({
          current: {
            temperature_2m: 23.4,
            relative_humidity_2m: 48,
            wind_speed_10m: 9.6,
            wind_direction_10m: 225,
          },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const req = new NextRequest(
      "http://localhost:3000/api/aqi?lat=48.856&lon=2.352&name=Paris&city=Paris&country=France"
    );
    const res = await GET(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.source).toBe("open-meteo");
    expect(data.location).toMatchObject({
      name: "Paris",
      city: "Paris",
      country: "France",
    });
    expect(data.current).toMatchObject({
      aqi: 88,
      europeanAqi: 64,
      dominantPollutant: "PM2.5",
      pm25: 32.4,
      pm10: 41.2,
      o3: 61.5,
      no2: 19.8,
      so2: 6.1,
      co: 310,
      temperature: 23.4,
      humidity: 48,
      windSpeed: 9.6,
      windDirection: 225,
    });
    expect(data.hourly).toHaveLength(24);
  });

  it("normalizes Open-Meteo geocoding search results for ?q=", async () => {
    globalThis.fetch = vi.fn(async () => {
      return new Response(
        JSON.stringify({
          results: [
            {
              id: 1850147,
              name: "Tokyo",
              country: "Japan",
              admin1: "Tokyo",
              latitude: 35.6895,
              longitude: 139.6917,
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as typeof fetch;

    const req = new NextRequest("http://localhost:3000/api/aqi?q=Tokyo");
    const res = await GET(req);
    expect(res.status).toBe(200);

    const data = await res.json();
    expect(data.results).toEqual([
      {
        id: 1850147,
        name: "Tokyo",
        country: "Japan",
        admin1: "Tokyo",
        latitude: 35.6895,
        longitude: 139.6917,
      },
    ]);
  });
});
