"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SEASON,
  getSeasonData,
  hasLoadedSeasonData,
  registerSeasonData,
  SEASONS,
  type SeasonDataset,
  type SeasonId,
  type SeasonMeta,
} from "@/lib/seasonData";

interface SeasonContextValue {
  season: SeasonId;
  setSeason: (next: SeasonId) => void;
  seasonMeta: SeasonMeta;
  data: SeasonDataset;
  isLoadingSeason: boolean;
  currentGw: number | null;
}

const SeasonContext = createContext<SeasonContextValue | null>(null);

const STORAGE_KEY = "fip_season";
const LIVE_CACHE_KEY = "fip_live_season_2627_v1";
const LIVE_CACHE_TTL_MS = 5 * 60 * 1000;

interface CachedLivePayload {
  ts: number;
  currentGw: number | null;
  dataset: SeasonDataset;
}

export function SeasonProvider({ children }: { children: React.ReactNode }) {
  const [season, setSeasonState] = useState<SeasonId>(DEFAULT_SEASON);
  const [liveData2627, setLiveData2627] = useState<SeasonDataset | null>(() =>
    hasLoadedSeasonData("2627") ? getSeasonData("2627") : null
  );
  const [currentGw, setCurrentGw] = useState<number | null>(null);
  const [isLoadingLive, setIsLoadingLive] = useState<boolean>(
    !hasLoadedSeasonData("2627")
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "2425" || saved === "2526" || saved === "2627") {
        setSeasonState(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    // 1. Check fast sessionStorage cache first
    try {
      const raw = window.sessionStorage.getItem(LIVE_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as CachedLivePayload;
        if (
          parsed?.dataset?.players?.length > 0 &&
          Date.now() - parsed.ts < LIVE_CACHE_TTL_MS
        ) {
          registerSeasonData("2627", parsed.dataset);
          setLiveData2627(parsed.dataset);
          setCurrentGw(parsed.currentGw ?? null);
          setIsLoadingLive(false);
          return;
        }
      }
    } catch {
      // Ignore cache parse errors
    }

    // 2. Fetch fresh PL 26/27 dataset from Neon API
    async function loadLiveSeason() {
      try {
        const res = await fetch("/api/db/season/2627");
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        if (cancelled) return;

        const dataset: SeasonDataset = {
          players: json.players ?? [],
          similar: json.similar ?? {},
          photos: json.photos ?? {},
          roleMetrics: json.roleMetrics ?? {},
        };
        const gw = json.meta?.currentGw ?? null;

        registerSeasonData("2627", dataset);
        setLiveData2627(dataset);
        setCurrentGw(gw);

        try {
          const payload: CachedLivePayload = {
            ts: Date.now(),
            currentGw: gw,
            dataset,
          };
          window.sessionStorage.setItem(LIVE_CACHE_KEY, JSON.stringify(payload));
        } catch {
          // Ignore quota errors
        }
      } catch (err) {
        console.error("Failed to fetch live PL 26/27 season:", err);
      } finally {
        if (!cancelled) setIsLoadingLive(false);
      }
    }

    loadLiveSeason();
    return () => {
      cancelled = true;
    };
  }, []);

  const setSeason = (next: SeasonId) => {
    setSeasonState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const isLoadingSeason = season === "2627" && isLoadingLive && !liveData2627;

  const value = useMemo<SeasonContextValue>(
    () => ({
      season,
      setSeason,
      seasonMeta: SEASONS[season],
      data:
        season === "2627" && liveData2627
          ? liveData2627
          : getSeasonData(season),
      isLoadingSeason,
      currentGw,
    }),
    [season, liveData2627, isLoadingSeason, currentGw]
  );

  return (
    <SeasonContext.Provider value={value}>
      {isLoadingSeason ? (
        <div className="flex min-h-[55vh] flex-col items-center justify-center gap-3 px-4 text-center">
          <div className="h-7 w-7 animate-spin rounded-full border-2 border-emerald-400/30 border-t-emerald-400" />
          <p className="text-sm font-medium text-slate-300">
            Loading live Premier League 2026/27 data...
          </p>
        </div>
      ) : (
        children
      )}
    </SeasonContext.Provider>
  );
}

export function useSeason(): SeasonContextValue {
  const ctx = useContext(SeasonContext);
  if (!ctx) {
    throw new Error("useSeason must be used inside SeasonProvider");
  }
  return ctx;
}