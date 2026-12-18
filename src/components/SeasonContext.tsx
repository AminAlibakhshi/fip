"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  DEFAULT_SEASON,
  getSeasonData,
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
}

const SeasonContext = createContext<SeasonContextValue | null>(null);

const STORAGE_KEY = "fip_season";

export function SeasonProvider({ children }: { children: React.ReactNode }) {
  const [season, setSeasonState] = useState<SeasonId>(DEFAULT_SEASON);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === "2425" || saved === "2526") {
        setSeasonState(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  const setSeason = (next: SeasonId) => {
    setSeasonState(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
  };

  const value = useMemo<SeasonContextValue>(
    () => ({
      season,
      setSeason,
      seasonMeta: SEASONS[season],
      data: getSeasonData(season),
    }),
    [season]
  );

  return (
    <SeasonContext.Provider value={value}>{children}</SeasonContext.Provider>
  );
}

export function useSeason(): SeasonContextValue {
  const ctx = useContext(SeasonContext);
  if (!ctx) {
    throw new Error("useSeason must be used inside SeasonProvider");
  }
  return ctx;
}