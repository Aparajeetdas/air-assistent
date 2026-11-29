import { NextRequest, NextResponse } from "next/server";
import {
  fetchAirQualityAndWeather,
  fetchNeighborhoodStations,
  searchCities,
} from "@/lib/weather-client";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = searchParams.get("q");

  if (query !== null) {
    const results = await searchCities(query);
    return NextResponse.json({ results });
  }

  const latParam = searchParams.get("lat");
  const lonParam = searchParams.get("lon");
  const latitude = latParam ? Number(latParam) : 37.7749;
  const longitude = lonParam ? Number(lonParam) : -122.4194;

  if (Number.isNaN(latitude) || Number.isNaN(longitude)) {
    return NextResponse.json(
      { error: "Invalid latitude or longitude" },
      { status: 400 }
    );
  }

  const name = searchParams.get("name") ?? undefined;
  const city = searchParams.get("city") ?? (latParam ? undefined : "San Francisco");
  const country = searchParams.get("country") ?? (latParam ? undefined : "United States");
  const includeStations = searchParams.get("stations") === "true";

  const snapshot = await fetchAirQualityAndWeather({
    latitude,
    longitude,
    name,
    city,
    country,
  });

  if (includeStations) {
    const stations = await fetchNeighborhoodStations(latitude, longitude, snapshot);
    return NextResponse.json({ ...snapshot, stations });
  }

  return NextResponse.json(snapshot);
}
