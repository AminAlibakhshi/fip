"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  DEFAULT_SEASON,
  getSeasonData,
  hasLoadedSeasonData,
  isValidSeasonId,
  NEON_SEASONS,
  registerSeasonData,
  SEASONS,
  type SeasonDataset,
  type SeasonId,
  type SeasonMeta,
} from "@/lib/seasonData";

interface SeasonContextValue {
  season: SeasonId;
  setSeason: (next: SeasonId) => void;
  ensureSeasonLoaded: (target: SeasonId) => Promise<SeasonDataset | null>;
  seasonMeta: SeasonMeta;
  data: SeasonDataset;
  isLoadingSeason: boolean;
  currentGw: number | null;
  loadedVersion: number;
}

const SeasonContext = createContext<SeasonContextValue | null>(null);

const STORAGE_KEY = "fip_season_v2";
const LIVE_CACHE_TTL_MS = 15 * 60 * 1000;
const ARCHIVE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface CachedSeasonPayload {
  ts: number;
  currentGw: number | null;
  dataset: SeasonDataset;
}

const inFlightRequests = new Map<SeasonId, Promise<SeasonDataset | null>>();

function getCacheKey(id: SeasonId): string {
  return id === "2627" ? "fip_live_season_2627_v2" : `fip_season_cache_${id}_v1`;
}

function readLocalCache(id: SeasonId): {
  payload: CachedSeasonPayload | null;
  isFresh: boolean;
} {
  try {
    const raw = window.localStorage.getItem(getCacheKey(id));
    if (!raw) return { payload: null, isFresh: false };
    const parsed = JSON.parse(raw) as CachedSeasonPayload;
    if (!parsed?.dataset?.players?.length) {
      return { payload: null, isFresh: false };
    }
    const ttl = id === "2627" ? LIVE_CACHE_TTL_MS : ARCHIVE_CACHE_TTL_MS;
    return { payload: parsed, isFresh: Date.now() - parsed.ts < ttl };
  } catch {
    return { payload: null, isFresh: false };
  }
}

export function SeasonProvider({ children }: { children: React.ReactNode }) {
  const [season, setSeasonState] = useState<SeasonId>(DEFAULT_SEASON);
  const [loadedVersion, setLoadedVersion] = useState<number>(0);
  const [loadingSeasons, setLoadingSeasons] = useState<Record<string, boolean>>(
    () => ({ "2627": !hasLoadedSeasonData("2627") })
  );
  const [currentGw, setCurrentGw] = useState<number | null>(null);

  const ensureSeasonLoaded = useCallback(
    async (target: SeasonId): Promise<SeasonDataset | null> => {
      if (!NEON_SEASONS.has(target)) {
        return getSeasonData(target);
      }

      const { payload, isFresh } = readLocalCache(target);
      if (payload && !hasLoadedSeasonData(target)) {
        registerSeasonData(target, payload.dataset);
        if (target === "2627" && payload.currentGw != null) {
          setCurrentGw(payload.currentGw);
        }
        setLoadedVersion((v) => v + 1);
      }

      if (isFresh && hasLoadedSeasonData(target)) {
        setLoadingSeasons((prev) =>
          prev[target] ? { ...prev, [target]: false } : prev
        );
        return getSeasonData(target);
      }

      if (inFlightRequests.has(target)) {
        return inFlightRequests.get(target)!;
      }

      const showSpinner = !hasLoadedSeasonData(target);
      if (showSpinner) {
        setLoadingSeasons((prev) => ({ ...prev, [target]: true }));
      }

      const req = (async () => {
        try {
          const res = await fetch(`/api/db/season/${target}`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const json = await res.json();

          const dataset: SeasonDataset = {
            players: json.players ?? [],
            similar: json.similar ?? {},
            photos: json.photos ?? {},
            roleMetrics: json.roleMetrics ?? {},
          };
          const gw = json.meta?.currentGw ?? null;

          registerSeasonData(target, dataset);
          if (target === "2627") {
            setCurrentGw(gw);
          }
          setLoadedVersion((v) => v + 1);

          try {
            const toCache: CachedSeasonPayload = {
              ts: Date.now(),
              currentGw: gw,
              dataset,
            };
            window.localStorage.setItem(
              getCacheKey(target),
              JSON.stringify(toCache)
            );
          } catch {
            // Ignore quota errors
          }

          return dataset;
        } catch (err) {
          console.error(`Failed to fetch PL ${target} season:`, err);
          return hasLoadedSeasonData(target) ? getSeasonData(target) : null;
        } finally {
          inFlightRequests.delete(target);
          setLoadingSeasons((prev) => ({ ...prev, [target]: false }));
        }
      })();

      inFlightRequests.set(target, req);
      return req;
    },
    []
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (isValidSeasonId(saved)) {
        setSeasonState(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  useEffect(() => {
    void ensureSeasonLoaded("2627");
  }, [ensureSeasonLoaded]);

  useEffect(() => {
    if (NEON_SEASONS.has(season)) {
      void ensureSeasonLoaded(season);
    }
  }, [season, ensureSeasonLoaded]);

  const setSeason = useCallback(
    (next: SeasonId) => {
      setSeasonState(next);
      if (NEON_SEASONS.has(next)) {
        void ensureSeasonLoaded(next);
      }
      try {
        window.localStorage.setItem(STORAGE_KEY, next);
      } catch {
        // Ignore storage errors
      }
    },
    [ensureSeasonLoaded]
  );

  const isLoadingSeason = Boolean(
    loadingSeasons[season] && !hasLoadedSeasonData(season)
  );

  const value = useMemo<SeasonContextValue>(
    () => ({
      season,
      setSeason,
      ensureSeasonLoaded,
      seasonMeta: SEASONS[season],
      data: getSeasonData(season),
      isLoadingSeason,
      currentGw,
      loadedVersion,
    }),
    [
      season,
      setSeason,
      ensureSeasonLoaded,
      isLoadingSeason,
      currentGw,
      loadedVersion,
    ]
  );

  const activeMeta = SEASONS[season];

  return (
    <SeasonContext.Provider value={value}>
      {isLoadingSeason && (
        <div className="pointer-events-none fixed inset-x-0 top-16 z-40 flex justify-center px-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-slate-900/95 px-3.5 py-1.5 text-xs font-medium text-emerald-300 shadow-lg backdrop-blur">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-emerald-400/30 border-t-emerald-400" />
            {activeMeta.isLive
              ? `Syncing live PL ${activeMeta.shortLabel} data...`
              : `Loading PL ${activeMeta.shortLabel} archive...`}
          </div>
        </div>
      )}
      {children}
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