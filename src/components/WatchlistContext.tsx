"use client";

import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import type { SeasonId } from "@/lib/seasonData";

export type WatchlistTag = "Target" | "Monitor" | "Backup" | "Gem";

export interface WatchlistItem {
  key: string;
  id: number;
  season: SeasonId;
  note: string;
  tag: WatchlistTag;
  addedAt: number;
}

interface WatchlistContextValue {
  items: WatchlistItem[];
  count: number;
  isSaved: (id: number, season: SeasonId) => boolean;
  toggleSave: (id: number, season: SeasonId) => void;
  updateNote: (id: number, season: SeasonId, note: string) => void;
  updateTag: (id: number, season: SeasonId, tag: WatchlistTag) => void;
  removeItem: (id: number, season: SeasonId) => void;
  clearAll: () => void;
}

const WatchlistContext = createContext<WatchlistContextValue | null>(null);
const STORAGE_KEY = "fip_watchlist_v1";

function makeKey(id: number, season: SeasonId): string {
  return `${season}:${id}`;
}

export function WatchlistProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<WatchlistItem[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setItems(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items, hydrated]);

  const value = useMemo<WatchlistContextValue>(() => {
    const keySet = new Set(items.map((i) => i.key));

    return {
      items,
      count: items.length,
      isSaved: (id, season) => keySet.has(makeKey(id, season)),
      toggleSave: (id, season) => {
        const key = makeKey(id, season);
        setItems((prev) => {
          if (prev.some((i) => i.key === key)) {
            return prev.filter((i) => i.key !== key);
          }
          return [
            {
              key,
              id,
              season,
              note: "",
              tag: "Target",
              addedAt: Date.now(),
            },
            ...prev,
          ];
        });
      },
      updateNote: (id, season, note) => {
        const key = makeKey(id, season);
        setItems((prev) =>
          prev.map((i) => (i.key === key ? { ...i, note } : i))
        );
      },
      updateTag: (id, season, tag) => {
        const key = makeKey(id, season);
        setItems((prev) =>
          prev.map((i) => (i.key === key ? { ...i, tag } : i))
        );
      },
      removeItem: (id, season) => {
        const key = makeKey(id, season);
        setItems((prev) => prev.filter((i) => i.key !== key));
      },
      clearAll: () => setItems([]),
    };
  }, [items]);

  return (
    <WatchlistContext.Provider value={value}>
      {children}
    </WatchlistContext.Provider>
  );
}

export function useWatchlist(): WatchlistContextValue {
  const ctx = useContext(WatchlistContext);
  if (!ctx) {
    throw new Error("useWatchlist must be used inside WatchlistProvider");
  }
  return ctx;
}