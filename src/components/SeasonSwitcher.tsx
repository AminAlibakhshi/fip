"use client";

import React, { Suspense } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useSeason } from "@/components/SeasonContext";
import {
  ALL_SEASONS,
  clubSlug,
  findMatchingPlayer,
  getSeasonData,
  SEASONS,
  type SeasonId,
} from "@/lib/seasonData";

function SeasonSwitcherInner() {
  const { season, setSeason, ensureSeasonLoaded, currentGw } = useSeason();
  const pathname = usePathname();
  const router = useRouter();
  const searchParams = useSearchParams();

  const handleSwitch = async (nextSeason: SeasonId) => {
    if (nextSeason === season) return;

    const currentData = getSeasonData(season);
    setSeason(nextSeason);

    const nextData =
      (await ensureSeasonLoaded(nextSeason)) ?? getSeasonData(nextSeason);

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
  const tooltip =
    activeMeta.isLive && currentGw
      ? `Premier League ${activeMeta.label} (Live · GW ${currentGw})`
      : `Premier League ${activeMeta.label}`;

  return (
    <div
      className="relative inline-flex shrink-0 items-center"
      title={tooltip}
    >
      {activeMeta.isLive && (
        <span
          className="pointer-events-none absolute left-2.5 h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
          aria-hidden="true"
        />
      )}
      <select
        value={season}
        onChange={(e) => void handleSwitch(e.target.value as SeasonId)}
        aria-label="Select Premier League season"
        className={`h-8 cursor-pointer appearance-none rounded-lg border border-emerald-500/35 bg-slate-900/90 pr-6 text-xs font-bold text-emerald-300 transition hover:border-emerald-400/60 focus:border-emerald-400 focus:outline-none ${
          activeMeta.isLive ? "pl-5.5" : "pl-2.5"
        }`}
      >
        {ALL_SEASONS.map((id) => {
          const meta = SEASONS[id];
          return (
            <option key={id} value={id} className="bg-slate-900 text-white">
              PL {meta.shortLabel}
              {meta.isLive ? " · Live" : ""}
            </option>
          );
        })}
      </select>
      <svg
        className="pointer-events-none absolute right-2 h-3.5 w-3.5 text-emerald-300/80"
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
  );
}

export default function SeasonSwitcher() {
  return (
    <Suspense
      fallback={
        <div className="h-8 w-[104px] rounded-lg border border-white/[0.08] bg-white/[0.04]" />
      }
    >
      <SeasonSwitcherInner />
    </Suspense>
  );
}