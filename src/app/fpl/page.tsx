"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSeason } from "@/components/SeasonContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import { WatchlistButton } from "@/components/WatchlistButton";
import MyFplTeamPanel from "@/components/MyFplTeamPanel";
import FixtureSwingMatrix from "@/components/FixtureSwingMatrix";
import FplMarketPanel from "@/components/FplMarketPanel";
import { getClubAccent } from "@/components/clubTheme";
import {
  buildFplPlanner,
  type FplPos,
  type HorizonMode,
  type PlannerMode,
  type ScoredFplPlayer,
} from "@/lib/fplEngine";
import type { NextFixture, SeasonId } from "@/lib/seasonData";

type MainView = "my_team" | "planner" | "fixtures" | "market";
type DetailTab = "positions" | "captains" | "differentials";

function fdrPillClass(fdr: number): string {
  if (fdr <= 2) return "border-emerald-500/40 bg-emerald-500/20 text-emerald-300";
  if (fdr === 3) return "border-slate-500/35 bg-slate-800/80 text-slate-200";
  if (fdr === 4) return "border-amber-500/40 bg-amber-500/20 text-amber-300";
  return "border-rose-500/40 bg-rose-500/20 text-rose-300";
}

function FormDots({ last5 }: { last5?: string }) {
  if (!last5) return null;
  return (
    <span className="inline-flex items-center gap-0.5" title={`Last 5: ${last5}`}>
      {last5.split("").map((ch, idx) => {
        const cls =
          ch === "W"
            ? "bg-emerald-500/25 text-emerald-300 border-emerald-500/40"
            : ch === "D"
              ? "bg-amber-500/20 text-amber-300 border-amber-500/35"
              : "bg-rose-500/20 text-rose-300 border-rose-500/40";
        return (
          <span
            key={idx}
            className={`inline-flex h-4 w-4 items-center justify-center rounded border text-[9px] font-bold ${cls}`}
          >
            {ch}
          </span>
        );
      })}
    </span>
  );
}

function FixtureTicker({ fixtures }: { fixtures: NextFixture[] }) {
  return (
    <div className="flex flex-wrap items-center gap-1">
      {fixtures.slice(0, 5).map((fx) => (
        <span
          key={`${fx.gw}-${fx.opp}-${fx.is_home ? "h" : "a"}`}
          title={`GW ${fx.gw}: vs ${fx.opp} (${fx.is_home ? "Home" : "Away"}) · FDR ${fx.fdr}${fx.opp_last5 ? ` · Opp L5: ${fx.opp_last5}` : ""}`}
          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold tabular-nums ${fdrPillClass(fx.fdr)}`}
        >
          {fx.opp} ({fx.is_home ? "H" : "A"})
        </span>
      ))}
    </div>
  );
}

function PitchPlayerCard({
  item,
  isCaptain,
  isVice,
  rowSize,
}: {
  item: ScoredFplPlayer;
  isCaptain: boolean;
  isVice: boolean;
  rowSize: number;
}) {
  const { player, projectedPts, nextFixture, matchupFactor } = item;
  const fpl = player.fpl;
  const edgePct = Math.round((matchupFactor - 1) * 100);
  const compact = rowSize >= 5;

  return (
    <Link
      href={`/players/${player.id}`}
      className={`group relative flex min-w-0 flex-1 flex-col items-center rounded-xl border border-white/10 bg-slate-950/85 text-center shadow-md backdrop-blur transition hover:-translate-y-0.5 hover:border-emerald-400/60 ${
        compact
          ? "max-w-[78px] px-1 py-1.5 sm:max-w-[126px] sm:p-2"
          : "max-w-[104px] px-1.5 py-1.5 sm:max-w-[132px] sm:p-2"
      }`}
    >
      {isCaptain && (
        <span className="absolute -right-1 -top-1 z-10 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-emerald-400 text-[9px] sm:text-[10px] font-black text-slate-950 shadow">
          C
        </span>
      )}
      {!isCaptain && isVice && (
        <span className="absolute -right-1 -top-1 z-10 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-sky-400 text-[9px] sm:text-[10px] font-black text-slate-950 shadow">
          V
        </span>
      )}

      <div
        className={
          compact
            ? "scale-[0.78] -my-1.5 sm:scale-100 sm:my-0"
            : "scale-90 -my-1 sm:scale-100 sm:my-0"
        }
      >
        <PlayerAvatar
          id={player.id}
          name={player.name}
          team={player.team}
          size="sm"
        />
      </div>

      <div className="mt-1 w-full truncate text-[9px] sm:text-xs font-bold text-white group-hover:text-emerald-300">
        {player.web_name || player.name}
      </div>

      <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1 text-[8px] sm:text-[10px] leading-tight tabular-nums">
        <span className="font-semibold text-amber-300">
          £{(fpl?.price ?? 0).toFixed(1)}
        </span>
        <span className="font-bold text-emerald-300">
          {isCaptain
            ? `${(projectedPts * 2).toFixed(1)}p·2×`
            : `${projectedPts.toFixed(1)}p`}
        </span>
      </div>

      {nextFixture && (
        <div className="mt-1 flex w-full items-center justify-center gap-0.5">
          <span
            className={`truncate rounded border px-1 py-0.5 text-[8px] sm:text-[9px] font-bold ${fdrPillClass(nextFixture.fdr)}`}
          >
            {nextFixture.opp}({nextFixture.is_home ? "H" : "A"})
          </span>
          {edgePct >= 6 && (
            <span className="hidden text-[9px] font-bold text-emerald-400 sm:inline">
              +{edgePct}%
            </span>
          )}
        </div>
      )}
    </Link>
  );
}

function RankedPickRow({
  item,
  rank,
  season,
  showCaptainDouble = false,
}: {
  item: ScoredFplPlayer;
  rank: number;
  season: SeasonId;
  showCaptainDouble?: boolean;
}) {
  const { player, projectedPts, matchupFactor, nextFixture, fixtures, reasons } =
    item;
  const fpl = player.fpl;
  const accent = getClubAccent(player.team);
  const edgePct = Math.round((matchupFactor - 1) * 100);

  return (
    <div className="relative min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-slate-900/65 p-3.5 sm:p-4 transition hover:border-emerald-500/35">
      <WatchlistButton
        id={player.id}
        season={season}
        className="absolute right-3 top-3 z-10"
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-3 pr-9 sm:pr-0">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-white/10 bg-slate-950 text-xs font-extrabold tabular-nums text-emerald-300">
            #{rank}
          </span>
          <PlayerAvatar
            id={player.id}
            name={player.name}
            team={player.team}
            size="sm"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${accent.badge}`}
              >
                {player.position}
              </span>
              <span className="truncate text-xs text-slate-400">
                {player.team}
              </span>
              <span className="text-xs font-bold tabular-nums text-amber-300">
                £{(fpl?.price ?? 0).toFixed(1)}m
              </span>
              <span className="text-[11px] tabular-nums text-slate-400">
                {fpl?.ownership.toFixed(1)}% own
              </span>
            </div>
            <Link
              href={`/players/${player.id}`}
              className="mt-0.5 block truncate text-sm sm:text-base font-bold text-white hover:text-emerald-300"
            >
              {player.name}
            </Link>
          </div>
        </div>

        <div className="flex items-center gap-3 sm:pr-10">
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-3 py-1.5 text-center tabular-nums">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-emerald-300/80">
              {showCaptainDouble ? "2× Capt Proj" : "Proj Pts"}
            </div>
            <div className="text-base font-extrabold text-emerald-300">
              {showCaptainDouble
                ? (projectedPts * 2).toFixed(1)
                : projectedPts.toFixed(1)}
            </div>
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-slate-950/70 px-3 py-1.5 text-center tabular-nums">
            <div className="text-[9px] font-semibold uppercase tracking-wider text-slate-400">
              Matchup
            </div>
            <div
              className={`text-sm font-bold ${
                edgePct > 0
                  ? "text-emerald-300"
                  : edgePct < 0
                    ? "text-rose-300"
                    : "text-slate-300"
              }`}
            >
              {edgePct >= 0 ? `+${edgePct}%` : `${edgePct}%`}
            </div>
          </div>
        </div>
      </div>

      {/* Proof & Evidence Strip */}
      <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] pt-2.5">
        {reasons.map((r, idx) => (
          <span
            key={idx}
            className="rounded-md border border-white/[0.08] bg-slate-950/80 px-2 py-0.5 text-[11px] text-slate-200"
          >
            {r}
          </span>
        ))}
        {nextFixture?.opp_last5 && (
          <span className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-slate-950/80 px-2 py-0.5 text-[11px] text-slate-300">
            <span>Opp L5:</span>
            <FormDots last5={nextFixture.opp_last5} />
          </span>
        )}
      </div>

      {/* Next 5 Fixtures Ticker */}
      {fixtures.length > 0 && (
        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              Next 5:
            </span>
            <FixtureTicker fixtures={fixtures} />
          </div>
          <Link
            href={`/players/${player.id}`}
            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300"
          >
            Full Profile →
          </Link>
        </div>
      )}
    </div>
  );
}

export default function FplPlannerPage() {
  const { season, setSeason, data, currentGw } = useSeason();
  const [mainView, setMainView] = useState<MainView>("my_team");
  const [mode, setMode] = useState<PlannerMode>("budget");
  const [horizon, setHorizon] = useState<HorizonMode>("next1");
  const [activeTab, setActiveTab] = useState<DetailTab>("positions");
  const [posTab, setPosTab] = useState<FplPos>("MID");

  const hasFixtureData = useMemo(
    () => data.players.some((p) => (p.fpl?.next_fixtures?.length ?? 0) > 0),
    [data.players]
  );

  const planner = useMemo(() => {
    if (!hasFixtureData) return null;
    return buildFplPlanner(data.players, data.roleMetrics, mode, horizon);
  }, [data.players, data.roleMetrics, hasFixtureData, mode, horizon]);

  const handleRefreshCache = () => {
    try {
      window.sessionStorage.removeItem("fip_live_season_2627_v1");
    } catch {
      // Ignore
    }
    window.location.reload();
  };

  if (season !== "2627") {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
            FPL Weekly Intelligence
          </p>
          <h1 className="mt-2 text-2xl font-extrabold text-white sm:text-3xl">
            Live Fixture Planner Requires PL 2026/27
          </h1>
          <p className="mx-auto mt-3 max-w-lg text-sm text-slate-400">
            You are currently browsing archived season data. Switch to the live{" "}
            <strong className="text-white">PL 26/27</strong> season to see My
            Team Analyzer, weekly Best XI picks, Fixture Swing Matrix, and
            upcoming matchups.
          </p>
          <button
            type="button"
            onClick={() => setSeason("2627")}
            className="mt-6 cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Switch to Live PL 26/27 →
          </button>
        </div>
      </main>
    );
  }

  if (!planner) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center">
        <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-8">
          <h1 className="text-xl font-bold text-white">
            Syncing Upcoming Fixtures...
          </h1>
          <p className="mt-2 text-sm text-slate-400">
            Your browser may still hold an older cached copy of PL 26/27 before
            fixtures were added.
          </p>
          <button
            type="button"
            onClick={handleRefreshCache}
            className="mt-5 cursor-pointer rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Refresh Live PL 26/27 Data
          </button>
        </div>
      </main>
    );
  }

  const { nextGw, bestXI, byPosition, captains, differentials } = planner;
  const horizonLabel =
    horizon === "next3" ? `GW ${nextGw}–${nextGw + 2}` : `GW ${nextGw}`;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* Header */}
      <section className="mb-5 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-300">
              FPL Hub · Live {horizonLabel}
            </p>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Auto-Synced Daily{currentGw ? ` · Post-GW ${currentGw}` : ""}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
            {mainView === "my_team"
              ? `My FPL Team Analyzer · ${horizonLabel}`
              : mainView === "fixtures"
                ? `Fixture Swing Matrix · GW ${nextGw}+`
                : mainView === "market"
                  ? `FPL Market Pulse & Alerts · GW ${nextGw}`
                  : `${horizonLabel} Optimal XI & Matchup Picks`}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Built deterministically from underlying xGI/DefCon per 90, player
            form, and{" "}
            <strong className="text-slate-200">
              real opponent Last-5 match results
            </strong>{" "}
            (goals conceded/scored in last 5 games, not just static table rank).
          </p>
        </div>

        {/* Horizon & Mode Controls */}
        {mainView !== "fixtures" && mainView !== "market" && (
          <div className="flex flex-wrap items-center gap-2">
            {mainView === "planner" && (
              <div className="inline-flex rounded-xl border border-white/[0.08] bg-slate-900/80 p-1 text-xs">
                <button
                  type="button"
                  title="£100m total squad budget minus ~£17m for 4 bench players"
                  onClick={() => setMode("budget")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition ${
                    mode === "budget"
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  £83m Budget XI
                </button>
                <button
                  type="button"
                  title="Uncapped Starting XI budget (ideal for Free Hit or Wildcard ceiling)"
                  onClick={() => setMode("free_hit")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition ${
                    mode === "free_hit"
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Free Hit XI
                </button>
              </div>
            )}

            <div className="inline-flex rounded-xl border border-white/[0.08] bg-slate-900/80 p-1 text-xs">
              <button
                type="button"
                onClick={() => setHorizon("next1")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition ${
                  horizon === "next1"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                GW {nextGw} Only
              </button>
              <button
                type="button"
                onClick={() => setHorizon("next3")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 font-semibold transition ${
                  horizon === "next3"
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Next 3 GWs
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Top-Level Hub View Switcher (My Team Analyzer First!) */}
      <div className="mb-6 inline-flex flex-wrap gap-1 rounded-2xl border border-white/[0.08] bg-slate-900/80 p-1 text-xs sm:text-sm font-bold">
        <button
          type="button"
          onClick={() => setMainView("my_team")}
          className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 transition sm:px-4 ${
            mainView === "my_team"
              ? "bg-emerald-500 text-slate-950 shadow"
              : "text-slate-300 hover:text-white"
          }`}
        >
          <span>My Team Analyzer</span>
          <span
            className={`rounded px-1.5 py-0.2 text-[9px] font-black uppercase ${
              mainView === "my_team"
                ? "bg-slate-950/20 text-slate-950"
                : "bg-emerald-500/20 text-emerald-300"
            }`}
          >
            Live
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMainView("planner")}
          className={`cursor-pointer rounded-xl px-3.5 py-2 transition sm:px-4 ${
            mainView === "planner"
              ? "bg-emerald-500 text-slate-950 shadow"
              : "text-slate-300 hover:text-white"
          }`}
        >
          GW {nextGw} Optimal XI
        </button>
        <button
          type="button"
          onClick={() => setMainView("fixtures")}
          className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 transition sm:px-4 ${
            mainView === "fixtures"
              ? "bg-emerald-500 text-slate-950 shadow"
              : "text-slate-300 hover:text-white"
          }`}
        >
          <span>Fixture Swing</span>
          <span
            className={`rounded px-1.5 py-0.2 text-[9px] font-black uppercase ${
              mainView === "fixtures"
                ? "bg-slate-950/20 text-slate-950"
                : "bg-sky-500/20 text-sky-300"
            }`}
          >
            5 GW
          </span>
        </button>
        <button
          type="button"
          onClick={() => setMainView("market")}
          className={`flex cursor-pointer items-center gap-1.5 rounded-xl px-3.5 py-2 transition sm:px-4 ${
            mainView === "market"
              ? "bg-emerald-500 text-slate-950 shadow"
              : "text-slate-300 hover:text-white"
          }`}
        >
          <span>Market &amp; Alerts</span>
          <span
            className={`rounded px-1.5 py-0.2 text-[9px] font-black uppercase ${
              mainView === "market"
                ? "bg-slate-950/20 text-slate-950"
                : "bg-amber-500/20 text-amber-300"
            }`}
          >
            Live
          </span>
        </button>
      </div>

      {mainView === "my_team" ? (
        <MyFplTeamPanel
          players={data.players}
          roleMap={data.roleMetrics}
          nextGw={nextGw}
          horizon={horizon}
          onOpenOptimalXI={() => setMainView("planner")}
        />
      ) : mainView === "fixtures" ? (
        <FixtureSwingMatrix
          players={data.players}
          roleMap={data.roleMetrics}
          nextGw={nextGw}
        />
      ) : mainView === "market" ? (
        <FplMarketPanel />
      ) : (
        <>
          {/* Summary KPI Bar */}
          <section className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Formation
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-white">
                {bestXI.formation}
              </div>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Starting XI Cost
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-amber-300">
                £{bestXI.totalCost.toFixed(1)}m
              </div>
              <div className="mt-0.5 text-[10px] text-slate-400">
                {mode === "budget"
                  ? "Cap £83m (~£17m bench)"
                  : "Uncapped Free Hit XI"}
              </div>
            </div>
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300/80">
                {horizon === "next3"
                  ? "Avg Pts / GW (2× C)"
                  : "Projected Pts (2× C)"}
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-emerald-300">
                {bestXI.totalProjected.toFixed(1)} pts
              </div>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Rules Enforced
              </div>
              <div className="mt-1 text-sm font-bold text-sky-300">
                Max 3/Club · Max 2 DEF
              </div>
            </div>
          </section>

          {/* Visual Football Pitch — Strict 1-Line Rows on Mobile & Desktop */}
          <section className="relative mb-8 overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-b from-emerald-950/60 via-slate-900/90 to-emerald-950/50 px-2 py-4 sm:p-6">
            <div
              className="pointer-events-none absolute inset-x-4 top-1/2 h-px bg-emerald-400/15 sm:inset-x-6"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-emerald-400/15 sm:h-24 sm:w-24"
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col gap-3.5 sm:gap-5">
              {/* GK Row */}
              <div className="flex flex-nowrap items-stretch justify-center gap-1 sm:gap-3">
                {bestXI.gk.map((item) => (
                  <PitchPlayerCard
                    key={item.player.id}
                    item={item}
                    isCaptain={item.player.id === bestXI.captainId}
                    isVice={item.player.id === bestXI.viceCaptainId}
                    rowSize={bestXI.gk.length}
                  />
                ))}
              </div>

              {/* DEF Row */}
              <div className="flex flex-nowrap items-stretch justify-center gap-1 sm:gap-3">
                {bestXI.def.map((item) => (
                  <PitchPlayerCard
                    key={item.player.id}
                    item={item}
                    isCaptain={item.player.id === bestXI.captainId}
                    isVice={item.player.id === bestXI.viceCaptainId}
                    rowSize={bestXI.def.length}
                  />
                ))}
              </div>

              {/* MID Row */}
              <div className="flex flex-nowrap items-stretch justify-center gap-1 sm:gap-3">
                {bestXI.mid.map((item) => (
                  <PitchPlayerCard
                    key={item.player.id}
                    item={item}
                    isCaptain={item.player.id === bestXI.captainId}
                    isVice={item.player.id === bestXI.viceCaptainId}
                    rowSize={bestXI.mid.length}
                  />
                ))}
              </div>

              {/* FWD Row */}
              <div className="flex flex-nowrap items-stretch justify-center gap-1 sm:gap-3">
                {bestXI.fwd.map((item) => (
                  <PitchPlayerCard
                    key={item.player.id}
                    item={item}
                    isCaptain={item.player.id === bestXI.captainId}
                    isVice={item.player.id === bestXI.viceCaptainId}
                    rowSize={bestXI.fwd.length}
                  />
                ))}
              </div>
            </div>
          </section>

          {/* Detailed Recommendations Tabs */}
          <section className="mb-8">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex rounded-xl border border-white/[0.08] bg-slate-900/70 p-1 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab("positions")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                    activeTab === "positions"
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Top Picks by Position
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("captains")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                    activeTab === "captains"
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Captaincy Radar
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("differentials")}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                    activeTab === "differentials"
                      ? "bg-emerald-500 text-slate-950"
                      : "text-slate-300 hover:text-white"
                  }`}
                >
                  Differentials (≤10%)
                </button>
              </div>

              {activeTab === "positions" && (
                <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] bg-slate-900/70 p-1 text-xs font-semibold">
                  {(["GK", "DEF", "MID", "FWD"] as FplPos[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setPosTab(p)}
                      className={`cursor-pointer rounded-lg px-3 py-1 transition ${
                        posTab === p
                          ? "bg-sky-400 text-slate-950"
                          : "text-slate-300 hover:text-white"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-3">
              {activeTab === "positions" &&
                byPosition[posTab].map((item, idx) => (
                  <RankedPickRow
                    key={item.player.id}
                    item={item}
                    rank={idx + 1}
                    season={season}
                  />
                ))}

              {activeTab === "captains" &&
                captains.map((item, idx) => (
                  <RankedPickRow
                    key={item.player.id}
                    item={item}
                    rank={idx + 1}
                    season={season}
                    showCaptainDouble
                  />
                ))}

              {activeTab === "differentials" &&
                differentials.map((item, idx) => (
                  <RankedPickRow
                    key={item.player.id}
                    item={item}
                    rank={idx + 1}
                    season={season}
                  />
                ))}
            </div>
          </section>

          {/* Transparent Methodology Box */}
          <section className="rounded-2xl border border-white/[0.08] bg-slate-900/50 p-4 text-xs text-slate-400">
            <h2 className="font-bold text-slate-200">
              How FDL Scores {horizonLabel} Matchups (Zero Hallucination)
            </h2>
            <p className="mt-1.5 leading-relaxed">
              Every available player (450+ mins) is scored from{" "}
              <strong className="text-slate-200">
                45% Component-Based Underlying Output
              </strong>{" "}
              (minutes-scaled xG/xA, Clean Sheets, threshold DefCon/90, Saves,
              and goals-conceded penalties),{" "}
              <strong className="text-slate-200">25% Season PPG</strong>,{" "}
              <strong className="text-slate-200">15% Damped Form</strong>, and{" "}
              <strong className="text-slate-200">15% Official ep_next</strong>,
              adjusted by a{" "}
              <strong className="text-emerald-300">
                Dynamic Opponent Last-5 Form Multiplier
              </strong>
              , rotation-risk detection, and primary set-piece duties.
            </p>
          </section>
        </>
      )}
    </main>
  );
}