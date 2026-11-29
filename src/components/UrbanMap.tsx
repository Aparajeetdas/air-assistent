"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  CircleMarker,
  Circle,
  Popup,
  useMap,
} from "react-leaflet";
import { Wind, Plus, Check, Compass } from "lucide-react";
import type { StationPoint } from "@/lib/weather-client";
import { getAqiMeta, formatWindDirection } from "@/lib/aqi-utils";
import { cn } from "@/lib/utils";
import "leaflet/dist/leaflet.css";

interface UrbanMapProps {
  center: [number, number];
  stations: StationPoint[];
  comparedIds: string[];
  onToggleCompare: (station: StationPoint) => void;
}

function RecenterMap({ center }: { center: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.setView(center, 12, { animate: true });
  }, [center, map]);
  return null;
}

export default function UrbanMap({
  center,
  stations,
  comparedIds,
  onToggleCompare,
}: UrbanMapProps) {
  return (
    <section
      aria-label="Interactive urban air quality map"
      className="relative h-[380px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 sm:h-[540px]"
    >
      <MapContainer
        center={center}
        zoom={12}
        scrollWheelZoom
        className="h-full w-full z-0"
      >
        <RecenterMap center={center} />
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png"
        />

        {stations.map((station) => {
          const meta = getAqiMeta(station.aqi);
          const isCompared = comparedIds.includes(station.id);

          return (
            <div key={station.id}>
              {/* Translucent AQI heatmap aura */}
              <Circle
                center={[station.latitude, station.longitude]}
                radius={1600}
                pathOptions={{
                  color: "transparent",
                  fillColor: meta.color,
                  fillOpacity: 0.16,
                }}
              />

              {/* Clickable station pin */}
              <CircleMarker
                center={[station.latitude, station.longitude]}
                radius={isCompared ? 13 : 10}
                pathOptions={{
                  color: isCompared ? "#38bdf8" : "#ffffff",
                  weight: isCompared ? 3 : 1.5,
                  fillColor: meta.color,
                  fillOpacity: 0.92,
                }}
              >
                <Popup>
                  <div className="min-w-[210px] space-y-2.5 p-1">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-semibold text-white">
                          {station.name}
                        </p>
                        <p className="text-xs text-slate-400">{station.district}</p>
                      </div>
                      <span
                        className="rounded-md px-2 py-0.5 text-xs font-bold text-slate-950"
                        style={{ backgroundColor: meta.color }}
                      >
                        AQI {station.aqi}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-1.5 rounded-lg bg-slate-900/90 p-2 text-center text-xs">
                      <div>
                        <p className="text-[10px] text-slate-400">PM2.5</p>
                        <p className="font-semibold text-slate-100">{station.pm25}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">PM10</p>
                        <p className="font-semibold text-slate-100">{station.pm10}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400">NO₂</p>
                        <p className="font-semibold text-slate-100">{station.no2}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-xs text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Wind className="h-3.5 w-3.5 text-sky-400" />
                        {station.windSpeed} km/h
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Compass className="h-3.5 w-3.5 text-emerald-400" />
                        {formatWindDirection(station.windDirection)} ({station.windDirection}°)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onToggleCompare(station)}
                      aria-label={
                        isCompared
                          ? `Remove ${station.district} from comparison`
                          : `Add ${station.district} to comparison`
                      }
                      className={cn(
                        "flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                        isCompared
                          ? "bg-sky-500/20 text-sky-300 border border-sky-500/40"
                          : "bg-sky-500 text-slate-950 hover:bg-sky-400"
                      )}
                    >
                      {isCompared ? (
                        <>
                          <Check className="h-3.5 w-3.5" />
                          In Comparison ({comparedIds.length}/3)
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" />
                          Compare District
                        </>
                      )}
                    </button>
                  </div>
                </Popup>
              </CircleMarker>
            </div>
          );
        })}
      </MapContainer>

      {/* Map legend */}
      <div
        aria-label="AQI color scale legend"
        className="pointer-events-none absolute bottom-3 left-3 z-[400] flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-[11px] text-slate-300 backdrop-blur"
      >
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> 0–50 Good
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> 51–100 Mod
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" /> 101–150 Sens
        </span>
        <span className="flex items-center gap-1">
          <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> 151+ Unhealthy
        </span>
      </div>
    </section>
  );
}
