"use client";

import { useState, useEffect, useRef } from "react";
import { Search, LocateFixed, Loader2, MapPin } from "lucide-react";
import type { GeocodingResult } from "@/lib/weather-client";

interface LocationSearchProps {
  onSelectLocation: (loc: {
    name: string;
    city: string;
    country?: string;
    latitude: number;
    longitude: number;
  }) => void;
  currentLabel: string;
}

export function LocationSearch({
  onSelectLocation,
  currentLabel,
}: LocationSearchProps) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<GeocodingResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/aqi?q=${encodeURIComponent(query.trim())}`);
        if (res.ok) {
          const data = await res.json();
          setResults(data.results ?? []);
          setOpen(true);
        }
      } finally {
        setLoading(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  function handleGeolocate() {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSelectLocation({
          name: "Current Location",
          city: "Current Location",
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
        setLocating(false);
        setOpen(false);
      },
      () => {
        setLocating(false);
      },
      { timeout: 8000 }
    );
  }

  return (
    <div ref={wrapperRef} className="relative w-full max-w-md">
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <input
            type="text"
            value={query}
            role="combobox"
            aria-label="Search city or neighborhood"
            aria-expanded={open && results.length > 0}
            aria-controls="city-search-results"
            onFocus={() => results.length > 0 && setOpen(true)}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search city (current: ${currentLabel})...`}
            className="w-full rounded-xl border border-slate-800 bg-slate-900/90 py-2.5 pl-9 pr-8 text-xs text-white placeholder:text-slate-400 focus:border-sky-500/60 focus:outline-none sm:text-sm"
          />
          {loading && (
            <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-sky-400" aria-hidden="true" />
          )}
        </div>

        <button
          type="button"
          onClick={handleGeolocate}
          disabled={locating}
          aria-label="Auto-detect my current location"
          title="Auto-detect my location"
          className="flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-sky-500/50 hover:text-sky-300 disabled:opacity-50"
        >
          {locating ? (
            <Loader2 className="h-4 w-4 animate-spin text-sky-400" aria-hidden="true" />
          ) : (
            <LocateFixed className="h-4 w-4 text-sky-400" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">Detect</span>
        </button>
      </div>

      {open && results.length > 0 && (
        <div
          id="city-search-results"
          role="listbox"
          aria-label="City search suggestions"
          className="absolute left-0 right-0 top-full z-40 mt-2 overflow-hidden rounded-xl border border-slate-800 bg-slate-900 shadow-2xl"
        >
          {results.map((item) => (
            <button
              key={item.id}
              type="button"
              role="option"
              aria-selected={false}
              onClick={() => {
                onSelectLocation({
                  name: item.name,
                  city: item.name,
                  country: item.country,
                  latitude: item.latitude,
                  longitude: item.longitude,
                });
                setQuery("");
                setOpen(false);
              }}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs transition-colors hover:bg-slate-800/80"
            >
              <div className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-sky-400" />
                <span className="font-medium text-white">{item.name}</span>
                {item.admin1 && (
                  <span className="text-slate-400">{item.admin1}</span>
                )}
              </div>
              <span className="text-slate-500">{item.country}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
