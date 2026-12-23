"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PlayerAvatar from "@/components/PlayerAvatar";
import type { ChipHistoryItem, ChipKey } from "@/lib/chipAdvisor";
import { scorePlayerForFpl, type HorizonMode } from "@/lib/fplEngine";
import type { NextFixture, Player, RoleMetric } from "@/lib/seasonData";

const RIVAL_STORAGE_KEY = "fip_rival_fpl_team_id_v1";

export interface LivePlayerStat {
  points: number;
  minutes: number;
  goals: number;
  assists: number;
  cleanSheet: number;
  bonus: number;
  yellowCards: number;
  redCards: number;
  saves: number;
}

export interface LiveGwSummary {
  gw: number;
  isLive: boolean;
  isFinished: boolean;
  fixturesFinished: number;
  fixturesTotal: number;
  grossPoints: number;
  transferCost: number;
  netPoints: number;
  benchPoints: number;
  playersPlayed: number;
  activeSquadSize: number;
  byElementId: Record<number, LivePlayerStat>;
}

export interface RivalRawPick {
  element: number;
  position: number;
  multiplier: number;
  is_captain: boolean;
  is_vice_captain: boolean;
}

export interface RivalTeamSummary {
  teamId: number;
  managerName: string;
  teamName: string;
  overallPoints: number;
  overallRank: number | null;
  bank: number;
  squadValue: number;
  chipsUsed?: ChipHistoryItem[];
  picks: RivalRawPick[];
  live?: LiveGwSummary | null;
  error?: string;
}

interface ResolvedPick {
  pick: RivalRawPick;
  player: Player;
  projectedPts: number;
  isStarter: boolean;
  status: string;
  nextFixture: NextFixture | null;
}

function getAvailableChipsForHalf(
  chipsUsed: ChipHistoryItem[] | undefined,
  nextGw: number
): ChipKey[] {
  const start = nextGw <= 19 ? 1 : 20;
  const end = nextGw <= 19 ? 19 : 38;
  const used = new Set(
    (chipsUsed ?? [])
      .filter((c) => c.event >= start && c.event <= end)
      .map((c) => c.name)
  );
  return (["wildcard", "bboost", "3xc", "freehit"] as ChipKey[]).filter(
    (k) => !used.has(k)
  );
}

const CHIP_SHORT: Record<ChipKey, string> = {
  wildcard: "WC",
  bboost: "BB",
  "3xc": "TC",
  freehit: "FH",
};

export default function RivalSpyPanel({
  myTeam,
  myStartingProjected,
  players,
  roleMap,
  nextGw,
  horizon,
}: {
  myTeam: RivalTeamSummary;
  myStartingProjected: number;
  players: Player[];
  roleMap: Record<string, RoleMetric>;
  nextGw: number;
  horizon: HorizonMode;
}) {
  const [rivalInput, setRivalInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rivalTeam, setRivalTeam] = useState<RivalTeamSummary | null>(null);

  const horizonLabel =
    horizon === "next3" ? `GW ${nextGw}–${nextGw + 2}` : `GW ${nextGw}`;

  const fetchRival = useCallback(
    async (rawId: string) => {
      const clean = rawId.trim();
      if (!/^\d{1,10}$/.test(clean)) {
        setError("Please enter a valid numeric Rival FPL Team ID.");
        return;
      }
      if (Number(clean) === myTeam.teamId) {
        setError("Enter a different Rival Team ID to compare against your squad.");
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/fpl/team/${clean}`);
        const json = (await res.json()) as RivalTeamSummary;
        if (!res.ok) {
          setError(json.error || "Could not load rival FPL team.");
          setRivalTeam(null);
        } else {
          setRivalTeam(json);
          try {
            window.localStorage.setItem(RIVAL_STORAGE_KEY, clean);
          } catch {
            // Ignore storage errors
          }
        }
      } catch {
        setError("Network error while loading rival FPL team.");
      } finally {
        setLoading(false);
      }
    },
    [myTeam.teamId]
  );

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(RIVAL_STORAGE_KEY);
      if (saved && /^\d{1,10}$/.test(saved) && Number(saved) !== myTeam.teamId) {
        setRivalInput(saved);
      }
    } catch {
      // Ignore
    }
  }, [myTeam.teamId]);

  const handleClearRival = () => {
    setRivalTeam(null);
    setRivalInput("");
    setError(null);
    try {
      window.localStorage.removeItem(RIVAL_STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const comparison = useMemo(() => {
    if (!rivalTeam) return null;

    const playerById = new Map<number, Player>();
    for (const p of players) {
      playerById.set(p.id, p);
    }

    const resolvePicks = (picks: RivalRawPick[]): ResolvedPick[] => {
      const list: ResolvedPick[] = [];
      for (const pick of picks) {
        const player = playerById.get(pick.element);
        if (!player) continue;
        const role = roleMap[String(player.id)];
        const sc = scorePlayerForFpl(player, role, horizon);
        const status = player.fpl?.status ?? "a";
        const fallbackPts =
          status === "i" || status === "s" || status === "u"
            ? 0
            : Number((player.fpl?.ep_next ?? 0).toFixed(1));

        list.push({
          pick,
          player,
          projectedPts: sc ? sc.projectedPts : fallbackPts,
          isStarter: pick.position <= 11,
          status,
          nextFixture: sc?.nextFixture ?? player.fpl?.next_fixtures?.[0] ?? null,
        });
      }
      return list;
    };

    const myResolved = resolvePicks(myTeam.picks);
    const rivalResolved = resolvePicks(rivalTeam.picks);

    const myStarters = myResolved.filter((m) => m.isStarter);
    const rivalStarters = rivalResolved.filter((m) => m.isStarter);

    const myCaptain = myStarters.find((m) => m.pick.is_captain) ?? null;
    const rivalCaptain = rivalStarters.find((m) => m.pick.is_captain) ?? null;

    const rivalStartingProjected =
      Math.round(
        (rivalStarters.reduce((s, m) => s + m.projectedPts, 0) +
          (rivalCaptain?.projectedPts ?? 0)) *
          10
      ) / 10;

    const myStarterIds = new Set(myStarters.map((m) => m.player.id));
    const rivalStarterIds = new Set(rivalStarters.map((m) => m.player.id));

    const myDifferentials = myStarters
      .filter((m) => !rivalStarterIds.has(m.player.id))
      .sort((a, b) => b.projectedPts - a.projectedPts);

    const rivalThreats = rivalStarters
      .filter((m) => !myStarterIds.has(m.player.id))
      .sort((a, b) => b.projectedPts - a.projectedPts);

    const sharedStarters = myStarters
      .filter((m) => rivalStarterIds.has(m.player.id))
      .sort((a, b) => b.projectedPts - a.projectedPts);

    const myDiffTotal =
      Math.round(
        myDifferentials.reduce((s, m) => s + m.projectedPts, 0) * 10
      ) / 10;
    const rivalThreatTotal =
      Math.round(rivalThreats.reduce((s, m) => s + m.projectedPts, 0) * 10) /
      10;

    const pointsGap = myTeam.overallPoints - rivalTeam.overallPoints;
    const projectedSwing =
      Math.round((myStartingProjected - rivalStartingProjected) * 10) / 10;

    const myAvailChips = getAvailableChipsForHalf(myTeam.chipsUsed, nextGw);
    const rivalAvailChips = getAvailableChipsForHalf(
      rivalTeam.chipsUsed,
      nextGw
    );

    const sameCaptain =
      !!myCaptain &&
      !!rivalCaptain &&
      myCaptain.player.id === rivalCaptain.player.id;

    const liveH2H =
      myTeam.live && rivalTeam.live && myTeam.live.gw === rivalTeam.live.gw
        ? {
            gw: myTeam.live.gw,
            isLive: myTeam.live.isLive,
            myNet: myTeam.live.netPoints,
            rivalNet: rivalTeam.live.netPoints,
            diff: myTeam.live.netPoints - rivalTeam.live.netPoints,
            myPlayed: myTeam.live.playersPlayed,
            myActive: myTeam.live.activeSquadSize,
            rivalPlayed: rivalTeam.live.playersPlayed,
            rivalActive: rivalTeam.live.activeSquadSize,
          }
        : null;

    return {
      rivalStartingProjected,
      pointsGap,
      projectedSwing,
      myCaptain,
      rivalCaptain,
      sameCaptain,
      myDifferentials,
      rivalThreats,
      sharedStarters,
      myDiffTotal,
      rivalThreatTotal,
      myAvailChips,
      rivalAvailChips,
      liveH2H,
    };
  }, [rivalTeam, myTeam, myStartingProjected, players, roleMap, horizon, nextGw]);

  return (
    <section
      id="rival-spy"
      className="scroll-mt-24 rounded-3xl border border-sky-500/25 bg-slate-900/65 p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 max-w-xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-sky-400">
            Mini-League Head-to-Head
          </p>
          <h3 className="mt-1 text-lg font-extrabold text-white sm:text-xl">
            ⚔️ Mini-League Rival Spy
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Enter a mini-league rival&apos;s Team ID to compare live GW points,
            Starting XI differentials, threats, captaincy, and remaining chips
            for <strong className="text-slate-200">{horizonLabel}</strong>.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void fetchRival(rivalInput);
          }}
          className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap"
        >
          <input
            type="text"
            inputMode="numeric"
            value={rivalInput}
            onChange={(e) => setRivalInput(e.target.value)}
            placeholder="Rival FPL Team ID..."
            className="w-40 rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2 text-xs font-semibold tabular-nums text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none sm:w-44 sm:text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="cursor-pointer whitespace-nowrap rounded-xl bg-sky-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-sky-300 disabled:opacity-60 sm:text-sm"
          >
            {loading ? "Spying..." : "Compare Rival"}
          </button>
          {rivalTeam && (
            <button
              type="button"
              onClick={handleClearRival}
              className="cursor-pointer whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-semibold text-slate-300 hover:bg-white/[0.08]"
            >
              Clear
            </button>
          )}
        </form>
      </div>

      {error && (
        <div className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-200">
          {error}
        </div>
      )}

      {rivalTeam && comparison && (
        <div className="mt-5 space-y-4">
          {/* Scoreboard KPI Row */}
          <div
            className={`grid gap-3 sm:grid-cols-2 ${
              comparison.liveH2H ? "lg:grid-cols-4" : "lg:grid-cols-3"
            }`}
          >
            {/* Overall Points Gap */}
            <div className="rounded-2xl border border-white/[0.08] bg-slate-950/60 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Overall Points Gap
              </div>
              <div
                className={`mt-1 text-xl font-black tabular-nums ${
                  comparison.pointsGap > 0
                    ? "text-emerald-300"
                    : comparison.pointsGap < 0
                      ? "text-rose-300"
                      : "text-slate-200"
                }`}
              >
                {comparison.pointsGap > 0
                  ? `+${comparison.pointsGap} pts ahead`
                  : comparison.pointsGap < 0
                    ? `${comparison.pointsGap} pts behind`
                    : "Level (0 pts)"}
              </div>
              <div className="mt-0.5 truncate text-[11px] tabular-nums text-slate-400">
                You {myTeam.overallPoints} vs {rivalTeam.teamName}{" "}
                {rivalTeam.overallPoints}
              </div>
            </div>

            {/* Live / Final GW H2H */}
            {comparison.liveH2H && (
              <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                  {comparison.liveH2H.isLive && (
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  )}
                  GW {comparison.liveH2H.gw}{" "}
                  {comparison.liveH2H.isLive ? "Live H2H" : "Final H2H"}
                </div>
                <div
                  className={`mt-1 text-xl font-black tabular-nums ${
                    comparison.liveH2H.diff > 0
                      ? "text-emerald-300"
                      : comparison.liveH2H.diff < 0
                        ? "text-rose-300"
                        : "text-slate-200"
                  }`}
                >
                  {comparison.liveH2H.diff > 0
                    ? `+${comparison.liveH2H.diff} pts`
                    : comparison.liveH2H.diff < 0
                      ? `${comparison.liveH2H.diff} pts`
                      : "Level (0)"}
                </div>
                <div className="mt-0.5 text-[11px] tabular-nums text-slate-300">
                  You {comparison.liveH2H.myNet} ({comparison.liveH2H.myPlayed}/
                  {comparison.liveH2H.myActive}) vs Rival{" "}
                  {comparison.liveH2H.rivalNet} (
                  {comparison.liveH2H.rivalPlayed}/
                  {comparison.liveH2H.rivalActive})
                </div>
              </div>
            )}

            {/* Projected GW Swing */}
            <div className="rounded-2xl border border-sky-500/25 bg-sky-500/10 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
                {horizonLabel} Projected Swing
              </div>
              <div
                className={`mt-1 text-xl font-black tabular-nums ${
                  comparison.projectedSwing > 0
                    ? "text-emerald-300"
                    : comparison.projectedSwing < 0
                      ? "text-rose-300"
                      : "text-slate-200"
                }`}
              >
                {comparison.projectedSwing > 0 ? "+" : ""}
                {comparison.projectedSwing.toFixed(1)} xP
              </div>
              <div className="mt-0.5 text-[11px] tabular-nums text-slate-300">
                You {myStartingProjected.toFixed(1)}p vs Rival{" "}
                {comparison.rivalStartingProjected.toFixed(1)}p
              </div>
            </div>

            {/* Chip Advantage */}
            <div className="rounded-2xl border border-white/[0.08] bg-slate-950/60 p-3.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Remaining Chips (Half {nextGw <= 19 ? 1 : 2})
              </div>
              <div className="mt-1.5 space-y-1 text-[11px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-emerald-300">You:</span>
                  <span className="font-bold text-slate-200">
                    {comparison.myAvailChips.length > 0
                      ? comparison.myAvailChips.map((c) => CHIP_SHORT[c]).join(" · ")
                      : "None left"}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-sky-300">Rival:</span>
                  <span className="font-bold text-slate-200">
                    {comparison.rivalAvailChips.length > 0
                      ? comparison.rivalAvailChips.map((c) => CHIP_SHORT[c]).join(" · ")
                      : "None left"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Captaincy Showdown */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-white/[0.08] bg-slate-950/50 px-4 py-2.5 text-xs">
            <span className="font-bold uppercase tracking-wider text-slate-400">
              Captaincy Clash
            </span>
            {comparison.sameCaptain && comparison.myCaptain ? (
              <span className="text-slate-300">
                Both captaining{" "}
                <strong className="text-white">
                  {comparison.myCaptain.player.web_name}
                </strong>{" "}
                (neutralized — differentials decide this GW)
              </span>
            ) : (
              <span className="text-slate-300">
                You:{" "}
                <strong className="text-emerald-300">
                  {comparison.myCaptain?.player.web_name ?? "—"} (
                  {((comparison.myCaptain?.projectedPts ?? 0) * 2).toFixed(1)}p
                  2×)
                </strong>{" "}
                vs Rival:{" "}
                <strong className="text-sky-300">
                  {comparison.rivalCaptain?.player.web_name ?? "—"} (
                  {((comparison.rivalCaptain?.projectedPts ?? 0) * 2).toFixed(1)}
                  p 2×)
                </strong>
              </span>
            )}
          </div>

          {/* Differentials vs Rival Threats */}
          <div className="grid gap-4 md:grid-cols-2">
            {/* Your Differentials */}
            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                  Your Differentials ({comparison.myDifferentials.length})
                </h4>
                <span className="rounded-md border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-emerald-200">
                  {comparison.myDiffTotal.toFixed(1)} xP
                </span>
              </div>

              {comparison.myDifferentials.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Identical Starting XI to your rival!
                </p>
              ) : (
                <div className="space-y-2">
                  {comparison.myDifferentials.map((m) => (
                    <Link
                      key={m.player.id}
                      href={`/players/${m.player.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-slate-950/70 p-2 transition hover:border-emerald-400/50"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PlayerAvatar
                          id={m.player.id}
                          name={m.player.name}
                          team={m.player.team}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">
                            {m.player.web_name}
                            {m.pick.is_captain ? " (C)" : ""}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {m.player.position} · {m.player.team}
                            {m.nextFixture
                              ? ` · ${m.nextFixture.opp}(${m.nextFixture.is_home ? "H" : "A"})`
                              : ""}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold tabular-nums text-emerald-300">
                        {m.projectedPts.toFixed(1)}p
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>

            {/* Rival Threats */}
            <div className="rounded-2xl border border-rose-500/25 bg-rose-500/[0.06] p-4">
              <div className="mb-3 flex items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-rose-300">
                  Rival Threats ({comparison.rivalThreats.length})
                </h4>
                <span className="rounded-md border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold tabular-nums text-rose-200">
                  {comparison.rivalThreatTotal.toFixed(1)} xP
                </span>
              </div>

              {comparison.rivalThreats.length === 0 ? (
                <p className="text-xs text-slate-400">
                  Your rival has zero differential starters!
                </p>
              ) : (
                <div className="space-y-2">
                  {comparison.rivalThreats.map((m, idx) => (
                    <Link
                      key={m.player.id}
                      href={`/players/${m.player.id}`}
                      className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.07] bg-slate-950/70 p-2 transition hover:border-rose-400/50"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <PlayerAvatar
                          id={m.player.id}
                          name={m.player.name}
                          team={m.player.team}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-xs font-bold text-white">
                              {m.player.web_name}
                              {m.pick.is_captain ? " (C)" : ""}
                            </span>
                            {idx === 0 && (
                              <span className="shrink-0 rounded border border-rose-500/40 bg-rose-500/20 px-1 py-0.5 text-[9px] font-black uppercase text-rose-200">
                                Top Threat
                              </span>
                            )}
                          </div>
                          <div className="truncate text-[10px] text-slate-400">
                            {m.player.position} · {m.player.team}
                            {m.nextFixture
                              ? ` · ${m.nextFixture.opp}(${m.nextFixture.is_home ? "H" : "A"})`
                              : ""}
                          </div>
                        </div>
                      </div>
                      <span className="shrink-0 text-xs font-extrabold tabular-nums text-rose-300">
                        {m.projectedPts.toFixed(1)}p
                      </span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Shared Core Strip */}
          <div className="rounded-2xl border border-white/[0.08] bg-slate-950/50 p-3.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span className="font-bold uppercase tracking-wider text-slate-400">
                Shared Starting XI ({comparison.sharedStarters.length}/11
                Overlap)
              </span>
              <span className="text-slate-400">
                Neutralized unless captained differently
              </span>
            </div>
            {comparison.sharedStarters.length === 0 ? (
              <p className="text-xs text-slate-400">
                Zero shared starters — 100% differential battle!
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {comparison.sharedStarters.map((m) => (
                  <Link
                    key={m.player.id}
                    href={`/players/${m.player.id}`}
                    className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-slate-200 transition hover:border-emerald-400/40 hover:text-emerald-300"
                  >
                    {m.player.web_name} · {m.projectedPts.toFixed(1)}p
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}