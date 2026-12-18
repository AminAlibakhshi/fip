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

const SEASON_ORDER: SeasonId[] = ["2425", "2526"];

function SeasonSwitcherInner() {
  const { season, setSeason } = useSeason();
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

  return (
    <div
      className="inline-flex shrink-0 items-center rounded-lg border border-white/[0.08] bg-white/[0.04] p-0.5 text-[11px]"
      role="group"
      aria-label="Select Premier League season"
    >
      {SEASON_ORDER.map((id) => {
        const active = season === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => handleSwitch(id)}
            className={`whitespace-nowrap rounded-md px-2 py-1 font-semibold transition cursor-pointer ${
              active
                ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                : "border border-transparent text-slate-400 hover:text-white"
            }`}
            title={`Premier League ${SEASONS[id].label}`}
          >
            <span className="hidden sm:inline">PL </span>
            {SEASONS[id].shortLabel}
          </button>
        );
      })}
    </div>
  );
}

export default function SeasonSwitcher() {
  return (
    <Suspense
      fallback={
        <div className="h-7 w-[92px] sm:w-[118px] rounded-lg border border-white/[0.08] bg-white/[0.04]" />
      }
    >
      <SeasonSwitcherInner />
    </Suspense>
  );
}