"use client";

import React, { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSeason } from "@/components/SeasonContext";
import {
  clubSlug,
  findMatchingPlayer,
  getSeasonData,
  SEASONS,
  type SeasonId,
} from "@/lib/seasonData";

const SEASON_ORDER: SeasonId[] = ["2425", "2526", "2627"];

function SeasonSwitcherInner() {
  const { season, setSeason, currentGw } = useSeason();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleSwitch = (nextSeason: SeasonId) => {
    if (nextSeason === season) return;

    const currentData = getSeasonData(season);
    const nextData = getSeasonData(nextSeason);

    setSeason(nextSeason);

    const playerMatch = pathname.match(/^\/players\/(\d+)$/);
    if (playerMatch) {
      const currentId = Number(playerMatch[1]);
      const currentPlayer = currentData.players.find((p) => p.id === currentId);
      if (currentPlayer) {
        const matched = findMatchingPlayer(nextSeason, currentPlayer);
        if (matched) {
          router.replace(`/players/${matched.id}`);
          return;
        }
      }
      router.replace("/");
      return;
    }

    if (pathname === "/compare") {
      const aParam = searchParams.get("a");
      const bParam = searchParams.get("b");
      const nextParams = new URLSearchParams();

      if (aParam) {
        const pA = currentData.players.find((p) => p.id === Number(aParam));
        const mA = pA ? findMatchingPlayer(nextSeason, pA) : undefined;
        if (mA) nextParams.set("a", String(mA.id));
      }
      if (bParam) {
        const pB = currentData.players.find((p) => p.id === Number(bParam));
        const mB = pB ? findMatchingPlayer(nextSeason, pB) : undefined;
        if (mB) nextParams.set("b", String(mB.id));
      }

      const qs = nextParams.toString();
      router.replace(qs ? `/compare?${qs}` : "/compare");
      return;
    }

    const clubMatch = pathname.match(/^\/clubs\/([^/]+)$/);
    if (clubMatch) {
      const slug = clubMatch[1];
      const exists = nextData.players.some((p) => clubSlug(p.team) === slug);
      if (!exists) {
        router.replace("/clubs");
      }
    }
  };

  const activeMeta = SEASONS[season];

  return (
    <>
      {/* Compact Dropdown on Mobile (< sm) to keep top header clean */}
      <div className="relative inline-flex shrink-0 items-center sm:hidden">
        {activeMeta.isLive && (
          <span
            className="pointer-events-none absolute left-2 h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
            aria-hidden="true"
          />
        )}
        <select
          value={season}
          onChange={(e) => handleSwitch(e.target.value as SeasonId)}
          aria-label="Select Premier League season"
          className={`h-7 cursor-pointer appearance-none rounded-lg border border-emerald-500/35 bg-slate-900/90 pr-5 text-[11px] font-bold text-emerald-300 focus:border-emerald-400 focus:outline-none ${
            activeMeta.isLive ? "pl-4.5" : "pl-2.5"
          }`}
        >
          {SEASON_ORDER.map((id) => (
            <option key={id} value={id} className="bg-slate-900 text-white">
              PL {SEASONS[id].shortLabel}
            </option>
          ))}
        </select>
        <svg
          className="pointer-events-none absolute right-1.5 h-3 w-3 text-emerald-300/80"
          viewBox="0 0 20 20"
          fill="currentColor"
          aria-hidden="true"
        >
          <path
            fillRule="evenodd"
            d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
            clipRule="evenodd"
          />
        </svg>
      </div>

      {/* Segmented Switcher on Tablet / Desktop (sm+) */}
      <div
        className="hidden shrink-0 items-center rounded-lg border border-white/[0.08] bg-white/[0.04] p-0.5 text-[11px] sm:inline-flex"
        role="group"
        aria-label="Select Premier League season"
      >
        {SEASON_ORDER.map((id) => {
          const active = season === id;
          const meta = SEASONS[id];
          const title =
            meta.isLive && currentGw
              ? `Premier League ${meta.label} (Live · GW ${currentGw})`
              : `Premier League ${meta.label}`;

          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSwitch(id)}
              className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2 py-1 font-semibold transition cursor-pointer ${
                active
                  ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                  : "border border-transparent text-slate-400 hover:text-white"
              }`}
              title={title}
            >
              {meta.isLive && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                  aria-hidden="true"
                />
              )}
              <span className="hidden lg:inline">PL </span>
              {meta.shortLabel}
            </button>
          );
        })}
      </div>
    </>
  );
}

export default function SeasonSwitcher() {
  return (
    <Suspense
      fallback={
        <div className="h-7 w-[76px] sm:w-[152px] rounded-lg border border-white/[0.08] bg-white/[0.04]" />
      }
    >
      <SeasonSwitcherInner />
    </Suspense>
  );
}