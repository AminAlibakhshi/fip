"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import PlayerAvatar from "@/components/PlayerAvatar";
import { getClubAccent } from "@/components/clubTheme";
import { scorePlayerForFpl, type ScoredFplPlayer } from "@/lib/fplEngine";
import type { NextFixture, Player, RoleMetric } from "@/lib/seasonData";

type SwingPerspective = "attack" | "defense";
type SwingWindow = 3 | 5;

interface ClubSwingRow {
  team: string;
  fixtures: NextFixture[];
  easeScore: number; // 0..100 (higher = easier fixtures)
  avgFdr: number;
  avgOppGoals: number | null;
  bestTarget: ScoredFplPlayer | null;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

/**
 * Computes a 0..100 fixture ease score for a single match.
 * Higher = easier fixture for the chosen perspective.
 */
function scoreFixtureEase(
  fx: NextFixture,
  perspective: SwingPerspective
): number {
  // Base from official FDR (1 -> 88, 2 -> 72, 3 -> 52, 4 -> 32, 5 -> 16)
  let score = 52 + (3 - fx.fdr) * 18;

  // Venue edge
  score += fx.is_home ? 7 : -6;

  // Real Opponent Last-5 Form adjustment
  if (perspective === "attack") {
    const ga5 = fx.opp_ga5 ?? 6.5;
    score += clamp((ga5 - 6.5) * 3.5, -16, 20);
  } else {
    const gf5 = fx.opp_gf5 ?? 6.5;
    score += clamp((6.5 - gf5) * 3.8, -16, 20);
  }

  return Math.round(clamp(score, 5, 98));
}

function cellColorClass(ease: number): string {
  if (ease >= 72) {
    return "border-emerald-500/45 bg-emerald-500/20 text-emerald-200";
  }
  if (ease >= 58) {
    return "border-emerald-500/25 bg-emerald-500/10 text-emerald-300";
  }
  if (ease >= 44) {
    return "border-slate-500/30 bg-slate-800/70 text-slate-200";
  }
  if (ease >= 30) {
    return "border-amber-500/40 bg-amber-500/15 text-amber-200";
  }
  return "border-rose-500/45 bg-rose-500/20 text-rose-200";
}

function easeBadgeClass(ease: number): string {
  if (ease >= 65) {
    return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  }
  if (ease >= 48) {
    return "border-sky-500/35 bg-sky-500/10 text-sky-300";
  }
  if (ease >= 36) {
    return "border-amber-500/35 bg-amber-500/10 text-amber-200";
  }
  return "border-rose-500/40 bg-rose-500/15 text-rose-300";
}

export default function FixtureSwingMatrix({
  players,
  roleMap,
  nextGw,
}: {
  players: Player[];
  roleMap: Record<string, RoleMetric>;
  nextGw: number;
}) {
  const [perspective, setPerspective] = useState<SwingPerspective>("attack");
  const [windowSize, setWindowSize] = useState<SwingWindow>(5);

  const { rows, gwHeaders } = useMemo(() => {
    const clubFixturesMap = new Map<string, NextFixture[]>();
    const clubPlayersMap = new Map<string, Player[]>();

    for (const p of players) {
      const list = clubPlayersMap.get(p.team) ?? [];
      list.push(p);
      clubPlayersMap.set(p.team, list);

      if (!clubFixturesMap.has(p.team) && (p.fpl?.next_fixtures?.length ?? 0) > 0) {
        clubFixturesMap.set(p.team, p.fpl!.next_fixtures!.slice(0, 5));
      }
    }

    const headers: number[] = [];
    for (let i = 0; i < windowSize; i++) {
      headers.push(nextGw + i);
    }

    const computed: ClubSwingRow[] = [];

    for (const [team, rawFixtures] of clubFixturesMap.entries()) {
      const slice = rawFixtures.slice(0, windowSize);
      if (slice.length === 0) continue;

      // Slight front-loading weight (upcoming GWs matter slightly more)
      const weights = windowSize === 3 ? [0.42, 0.33, 0.25] : [0.26, 0.23, 0.2, 0.17, 0.14];
      let weightedEase = 0;
      let totalW = 0;
      let fdrSum = 0;
      let oppGoalsSum = 0;
      let oppGoalsCount = 0;

      slice.forEach((fx, idx) => {
        const w = weights[idx] ?? 0.15;
        weightedEase += scoreFixtureEase(fx, perspective) * w;
        totalW += w;
        fdrSum += fx.fdr;
        const g = perspective === "attack" ? fx.opp_ga5 : fx.opp_gf5;
        if (g != null) {
          oppGoalsSum += g;
          oppGoalsCount += 1;
        }
      });

      const easeScore = Math.round(weightedEase / totalW);
      const avgFdr = Math.round((fdrSum / slice.length) * 100) / 100;
      const avgOppGoals =
        oppGoalsCount > 0
          ? Math.round((oppGoalsSum / oppGoalsCount) * 10) / 10
          : null;

      // Best player target from this club for the chosen perspective
      const squad = clubPlayersMap.get(team) ?? [];
      const eligiblePos =
        perspective === "attack" ? ["MID", "FWD"] : ["GK", "DEF"];
      let bestTarget: ScoredFplPlayer | null = null;

      for (const p of squad) {
        if (!eligiblePos.includes(p.position)) continue;
        const sc = scorePlayerForFpl(p, roleMap[String(p.id)], "next3");
        if (!sc) continue;
        if (!bestTarget || sc.projectedPts > bestTarget.projectedPts) {
          bestTarget = sc;
        }
      }

      computed.push({
        team,
        fixtures: slice,
        easeScore,
        avgFdr,
        avgOppGoals,
        bestTarget,
      });
    }

    computed.sort((a, b) => b.easeScore - a.easeScore);
    return { rows: computed, gwHeaders: headers };
  }, [players, roleMap, nextGw, perspective, windowSize]);

  const topThree = rows.slice(0, 3);

  return (
    <div className="space-y-6">
      {/* Controls & Header */}
      <section className="rounded-3xl border border-white/[0.08] bg-slate-900/65 p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">
              20-Club Schedule Radar · GW {nextGw}–{nextGw + windowSize - 1}
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
              Fixture Swing Matrix
            </h2>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              {perspective === "attack"
                ? "Ranked from best to toughest for attackers (MID/FWD) using venue, FDR, and opponent goals conceded in last 5 games (GA L5)."
                : "Ranked from best to toughest for clean sheets (GK/DEF) using venue, FDR, and opponent goals scored in last 5 games (GF L5)."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-white/[0.08] bg-slate-950/80 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setPerspective("attack")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                  perspective === "attack"
                    ? "bg-emerald-500 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Attacking (GA L5)
              </button>
              <button
                type="button"
                onClick={() => setPerspective("defense")}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                  perspective === "defense"
                    ? "bg-sky-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Defensive (GF L5)
              </button>
            </div>

            <div className="inline-flex rounded-xl border border-white/[0.08] bg-slate-950/80 p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setWindowSize(3)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                  windowSize === 3
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Next 3 GWs
              </button>
              <button
                type="button"
                onClick={() => setWindowSize(5)}
                className={`cursor-pointer rounded-lg px-3 py-1.5 transition ${
                  windowSize === 5
                    ? "bg-amber-400 text-slate-950"
                    : "text-slate-300 hover:text-white"
                }`}
              >
                Next 5 GWs
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Top 3 Clubs to Target */}
      {topThree.length > 0 && (
        <section className="grid gap-3 md:grid-cols-3">
          {topThree.map((club, idx) => {
            const accent = getClubAccent(club.team);
            return (
              <div
                key={club.team}
                className={`rounded-2xl border border-white/[0.08] bg-gradient-to-br ${accent.gradient} p-4`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      #{idx + 1} Best{" "}
                      {perspective === "attack" ? "Attack" : "Defense"} Run
                    </span>
                    <h3 className="mt-0.5 text-lg font-extrabold text-white">
                      {club.team}
                    </h3>
                  </div>
                  <span className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-sm font-black tabular-nums text-emerald-300">
                    {club.easeScore}/100
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap gap-1">
                  {club.fixtures.slice(0, 3).map((fx) => {
                    const ease = scoreFixtureEase(fx, perspective);
                    return (
                      <span
                        key={`${fx.gw}-${fx.opp}`}
                        className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${cellColorClass(ease)}`}
                      >
                        {fx.opp} ({fx.is_home ? "H" : "A"})
                      </span>
                    );
                  })}
                </div>

                {club.bestTarget && (
                  <Link
                    href={`/players/${club.bestTarget.player.id}`}
                    className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-slate-950/70 p-2 transition hover:border-emerald-400/50"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <PlayerAvatar
                        id={club.bestTarget.player.id}
                        name={club.bestTarget.player.name}
                        team={club.team}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <div className="text-[9px] uppercase tracking-wider text-slate-400">
                          Top Target
                        </div>
                        <div className="truncate text-xs font-bold text-white">
                          {club.bestTarget.player.web_name}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right tabular-nums">
                      <div className="text-xs font-extrabold text-emerald-300">
                        {club.bestTarget.projectedPts.toFixed(1)}p
                      </div>
                      <div className="text-[10px] text-amber-300">
                        £{(club.bestTarget.player.fpl?.price ?? 0).toFixed(1)}m
                      </div>
                    </div>
                  </Link>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Full 20-Club Matrix Table */}
      <section className="overflow-hidden rounded-3xl border border-white/[0.08] bg-slate-900/60">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-slate-950/60 text-[10px] uppercase tracking-wider text-slate-400">
                <th className="sticky left-0 z-10 bg-slate-950/95 px-4 py-3">
                  Rank · Club
                </th>
                <th className="px-3 py-3 text-center">Ease</th>
                {gwHeaders.map((gw) => (
                  <th key={gw} className="px-2 py-3 text-center">
                    GW {gw}
                  </th>
                ))}
                <th className="px-4 py-3 text-right">
                  Top {perspective === "attack" ? "Attacker" : "Defender"}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((club, idx) => (
                <tr key={club.team} className="hover:bg-white/[0.025]">
                  <td className="sticky left-0 z-10 bg-slate-900/95 px-4 py-2.5 font-bold text-white">
                    <div className="flex items-center gap-2">
                      <span className="w-5 text-[11px] font-semibold tabular-nums text-slate-500">
                        #{idx + 1}
                      </span>
                      <span className="truncate">{club.team}</span>
                    </div>
                  </td>

                  <td className="px-3 py-2.5 text-center">
                    <span
                      title={`Avg FDR: ${club.avgFdr}${
                        club.avgOppGoals !== null
                          ? ` · Avg Opp ${perspective === "attack" ? "GA" : "GF"} L5: ${club.avgOppGoals}`
                          : ""
                      }`}
                      className={`inline-block rounded-lg border px-2 py-0.5 text-[11px] font-extrabold tabular-nums ${easeBadgeClass(club.easeScore)}`}
                    >
                      {club.easeScore}
                    </span>
                  </td>

                  {gwHeaders.map((gw, colIdx) => {
                    const fx =
                      club.fixtures.find((f) => f.gw === gw) ??
                      club.fixtures[colIdx];
                    if (!fx) {
                      return (
                        <td
                          key={gw}
                          className="px-2 py-2.5 text-center text-slate-600"
                        >
                          —
                        </td>
                      );
                    }
                    const ease = scoreFixtureEase(fx, perspective);
                    const oppStat =
                      perspective === "attack" ? fx.opp_ga5 : fx.opp_gf5;
                    return (
                      <td key={`${club.team}-${gw}`} className="px-1.5 py-2">
                        <div
                          title={`GW ${fx.gw}: vs ${fx.opp} (${fx.is_home ? "Home" : "Away"}) · FDR ${fx.fdr}${
                            fx.opp_last5 ? ` · Opp L5: ${fx.opp_last5}` : ""
                          }`}
                          className={`rounded-lg border px-2 py-1.5 text-center ${cellColorClass(ease)}`}
                        >
                          <div className="font-extrabold leading-tight">
                            {fx.opp}{" "}
                            <span className="text-[10px] font-semibold opacity-80">
                              ({fx.is_home ? "H" : "A"})
                            </span>
                          </div>
                          <div className="mt-0.5 text-[9px] font-semibold opacity-85 tabular-nums">
                            {oppStat != null
                              ? `${perspective === "attack" ? "GA" : "GF"} L5: ${oppStat}`
                              : `FDR ${fx.fdr}`}
                          </div>
                        </div>
                      </td>
                    );
                  })}

                  <td className="px-4 py-2.5 text-right">
                    {club.bestTarget ? (
                      <Link
                        href={`/players/${club.bestTarget.player.id}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-emerald-300 hover:text-emerald-200"
                      >
                        <span className="max-w-[110px] truncate text-white hover:text-emerald-300">
                          {club.bestTarget.player.web_name}
                        </span>
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                          {club.bestTarget.projectedPts.toFixed(1)}p
                        </span>
                      </Link>
                    ) : (
                      <span className="text-slate-500">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}