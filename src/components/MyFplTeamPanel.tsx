"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import PlayerAvatar from "@/components/PlayerAvatar";
import RivalSpyPanel, {
  type LiveGwSummary,
  type LivePlayerStat,
} from "@/components/RivalSpyPanel";
import { getClubAccent } from "@/components/clubTheme";
import {
  evaluateFplChips,
  type ChipHistoryItem,
} from "@/lib/chipAdvisor";
import {
  scorePlayerForFpl,
  type HorizonMode,
  type ScoredFplPlayer,
} from "@/lib/fplEngine";
import type { NextFixture, Player, RoleMetric } from "@/lib/seasonData";

const STORAGE_KEY = "fip_my_fpl_team_id_v1";

type PitchMode = "xp" | "live";

interface RawPick {
  element: number;
  position: number;
  multiplier: number;
  is_captain: boolean;
  is_vice_captain: boolean;
}

interface TeamApiResponse {
  teamId: number;
  managerName: string;
  teamName: string;
  region: string | null;
  overallPoints: number;
  overallRank: number | null;
  currentGw: number;
  gwPoints: number;
  bank: number;
  squadValue: number;
  activeChip: string | null;
  chipsUsed?: ChipHistoryItem[];
  picks: RawPick[];
  live?: LiveGwSummary | null;
  error?: string;
}

interface SquadMember {
  pick: RawPick;
  player: Player;
  scored: ScoredFplPlayer | null;
  projectedPts: number;
  next1Pts: number;
  next3Pts: number;
  isStarter: boolean;
  status: string;
  nextFixture: NextFixture | null;
  liveStat: LivePlayerStat | null;
}

interface TransferPlan {
  outMember: SquadMember;
  maxBudget: number;
  reasonTag: string;
  bestGain: number;
  freeBenchAlt: { name: string; gain: number } | null;
  candidates: Array<{
    scored: ScoredFplPlayer;
    gain: number;
    remainingBank: number;
  }>;
}

interface WeeklyVerdict {
  badge: string;
  headline: string;
  detail: string;
  tone: "rose" | "sky" | "emerald" | "amber";
  showOptimalCta?: boolean;
}

const ACTIVE_CHIP_LABELS: Record<string, string> = {
  bboost: "Bench Boost Active",
  "3xc": "Triple Captain Active",
  freehit: "Free Hit Active",
  wildcard: "Wildcard Active",
};

function fdrPillClass(fdr: number): string {
  if (fdr <= 2) return "border-emerald-500/40 bg-emerald-500/20 text-emerald-300";
  if (fdr === 3) return "border-slate-500/35 bg-slate-800/80 text-slate-200";
  if (fdr === 4) return "border-amber-500/40 bg-amber-500/20 text-amber-300";
  return "border-rose-500/40 bg-rose-500/20 text-rose-300";
}

function statusPill(status: string): { label: string; cls: string } | null {
  if (status === "a") return null;
  if (status === "d") {
    return {
      label: "DBT",
      cls: "border-amber-500/50 bg-amber-500/20 text-amber-200",
    };
  }
  if (status === "s") {
    return {
      label: "SUS",
      cls: "border-rose-500/50 bg-rose-500/25 text-rose-200",
    };
  }
  return {
    label: "INJ",
    cls: "border-rose-500/50 bg-rose-500/25 text-rose-200",
  };
}

function verdictToneClass(tone: WeeklyVerdict["tone"]): {
  wrap: string;
  badge: string;
} {
  switch (tone) {
    case "rose":
      return {
        wrap: "border-rose-500/35 bg-rose-500/10",
        badge: "border-rose-500/45 bg-rose-500/20 text-rose-200",
      };
    case "sky":
      return {
        wrap: "border-sky-500/35 bg-sky-500/10",
        badge: "border-sky-500/45 bg-sky-500/20 text-sky-200",
      };
    case "amber":
      return {
        wrap: "border-amber-500/35 bg-amber-500/10",
        badge: "border-amber-500/45 bg-amber-500/20 text-amber-200",
      };
    default:
      return {
        wrap: "border-emerald-500/35 bg-emerald-500/10",
        badge: "border-emerald-500/45 bg-emerald-500/20 text-emerald-200",
      };
  }
}

function buildLiveBadgeText(
  stat: LivePlayerStat,
  position: string,
  isFinished: boolean
): string {
  if (stat.minutes === 0) {
    return isFinished ? "DNP" : "0'";
  }
  const parts: string[] = [];
  if (stat.goals > 0) parts.push(`⚽${stat.goals > 1 ? stat.goals : ""}`);
  if (stat.assists > 0) parts.push(`🅰️${stat.assists > 1 ? stat.assists : ""}`);
  if (stat.cleanSheet > 0 && (position === "GK" || position === "DEF")) {
    parts.push("CS");
  }
  if (stat.bonus > 0) parts.push(`★${stat.bonus}`);
  if (stat.redCards > 0) parts.push("🟥");
  else if (stat.yellowCards > 0) parts.push("🟨");

  if (parts.length === 0) {
    return `${stat.minutes}'`;
  }
  return parts.slice(0, 3).join(" ");
}

function SquadPitchCard({
  member,
  rowSize,
  benchLabel,
  pitchMode,
  isGwFinished,
}: {
  member: SquadMember;
  rowSize: number;
  benchLabel?: string;
  pitchMode: PitchMode;
  isGwFinished: boolean;
}) {
  const { pick, player, projectedPts, status, nextFixture, liveStat } = member;
  const fpl = player.fpl;
  const badge = statusPill(status);
  const compact = rowSize >= 5;
  const isDoubledCaptain = pick.is_captain && member.isStarter;
  const showLive = pitchMode === "live" && liveStat !== null;

  const liveMultiplier = pick.multiplier > 1 ? pick.multiplier : 1;
  const liveDisplayPts = showLive ? liveStat.points * liveMultiplier : 0;
  const livePtsColor = !showLive
    ? "text-emerald-300"
    : liveStat.points >= 8
      ? "text-emerald-300"
      : liveStat.points >= 4
        ? "text-sky-300"
        : liveStat.points < 0
          ? "text-rose-300"
          : liveStat.minutes === 0
            ? "text-slate-400"
            : "text-slate-200";

  return (
    <Link
      href={`/players/${player.id}`}
      title={
        showLive
          ? `${player.name} · ${liveDisplayPts} pts (${liveStat.minutes}' · ${liveStat.goals}G ${liveStat.assists}A · Bonus ${liveStat.bonus})`
          : isDoubledCaptain
            ? `Captain 2× (Base ${projectedPts.toFixed(1)} × 2 = ${(projectedPts * 2).toFixed(1)} xP)`
            : `${player.name} · ${projectedPts.toFixed(1)} xP`
      }
      className={`group relative flex min-w-0 flex-1 flex-col items-center rounded-xl border text-center shadow-md backdrop-blur transition hover:-translate-y-0.5 hover:border-emerald-400/60 ${
        showLive && liveStat.minutes === 0
          ? "border-white/10 bg-slate-950/65 opacity-80"
          : !showLive && status !== "a"
            ? "border-rose-500/50 bg-rose-950/35"
            : "border-white/10 bg-slate-950/85"
      } ${
        compact
          ? "max-w-[78px] px-1 py-1.5 sm:max-w-[126px] sm:p-2"
          : "max-w-[104px] px-1.5 py-1.5 sm:max-w-[132px] sm:p-2"
      }`}
    >
      {pick.is_captain && (
        <span className="absolute -right-1 -top-1 z-10 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-emerald-400 text-[9px] sm:text-[10px] font-black text-slate-950 shadow">
          C
        </span>
      )}
      {!pick.is_captain && pick.is_vice_captain && (
        <span className="absolute -right-1 -top-1 z-10 flex h-4 w-4 sm:h-5 sm:w-5 items-center justify-center rounded-full bg-sky-400 text-[9px] sm:text-[10px] font-black text-slate-950 shadow">
          V
        </span>
      )}
      {!showLive && badge && (
        <span
          className={`absolute -left-1 -top-1 z-10 rounded border px-1 py-0.2 text-[8px] font-black ${badge.cls}`}
        >
          {badge.label}
        </span>
      )}
      {benchLabel && (
        <span className="mb-0.5 text-[8px] font-bold uppercase tracking-wider text-slate-400">
          {benchLabel}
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

      {showLive ? (
        <>
          <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1 text-[9px] sm:text-[11px] leading-tight tabular-nums">
            <span className={`font-black ${livePtsColor}`}>
              {liveMultiplier > 1
                ? `${liveDisplayPts}p·${liveMultiplier}×`
                : `${liveDisplayPts}p`}
            </span>
          </div>
          <div className="mt-1 flex w-full items-center justify-center">
            <span
              className={`truncate rounded border px-1 py-0.5 text-[8px] sm:text-[9px] font-bold tabular-nums ${
                liveStat.minutes === 0
                  ? "border-slate-600/40 bg-slate-900/80 text-slate-400"
                  : liveStat.points >= 6
                    ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                    : "border-slate-500/35 bg-slate-800/80 text-slate-200"
              }`}
            >
              {buildLiveBadgeText(liveStat, player.position, isGwFinished)}
            </span>
          </div>
        </>
      ) : (
        <>
          <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1 text-[8px] sm:text-[10px] leading-tight tabular-nums">
            <span className="font-semibold text-amber-300">
              £{(fpl?.price ?? 0).toFixed(1)}
            </span>
            <span className="font-bold text-emerald-300">
              {isDoubledCaptain
                ? `${(projectedPts * 2).toFixed(1)}p·2×`
                : `${projectedPts.toFixed(1)}p`}
            </span>
          </div>

          {nextFixture && (
            <div className="mt-1 flex w-full items-center justify-center">
              <span
                className={`truncate rounded border px-1 py-0.5 text-[8px] sm:text-[9px] font-bold ${fdrPillClass(nextFixture.fdr)}`}
              >
                {nextFixture.opp}({nextFixture.is_home ? "H" : "A"})
              </span>
            </div>
          )}
        </>
      )}
    </Link>
  );
}

export default function MyFplTeamPanel({
  players,
  roleMap,
  nextGw,
  horizon,
  onOpenOptimalXI,
}: {
  players: Player[];
  roleMap: Record<string, RoleMetric>;
  nextGw: number;
  horizon: HorizonMode;
  onOpenOptimalXI?: () => void;
}) {
  const [teamIdInput, setTeamIdInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [teamData, setTeamData] = useState<TeamApiResponse | null>(null);
  const [pitchMode, setPitchMode] = useState<PitchMode>("xp");

  const fetchTeam = useCallback(async (rawId: string) => {
    const clean = rawId.trim();
    if (!/^\d{1,10}$/.test(clean)) {
      setError("Please enter a numeric FPL Team ID (e.g. 123456).");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/fpl/team/${clean}`);
      const json = (await res.json()) as TeamApiResponse;
      if (!res.ok) {
        setError(json.error || "Could not load FPL team.");
        setTeamData(null);
      } else {
        setTeamData(json);
        setPitchMode(json.live?.isLive ? "live" : "xp");
        try {
          window.localStorage.setItem(STORAGE_KEY, clean);
        } catch {
          // Ignore storage errors
        }
      }
    } catch {
      setError("Network error while loading your FPL team.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved && /^\d{1,10}$/.test(saved)) {
        setTeamIdInput(saved);
        void fetchTeam(saved);
      }
    } catch {
      // Ignore storage errors
    }
  }, [fetchTeam]);

  const handleClear = () => {
    setTeamData(null);
    setTeamIdInput("");
    setError(null);
    setPitchMode("xp");
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const scrollToRivalSpy = () => {
    const el = document.getElementById("rival-spy");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const jumpToLivePitch = () => {
    setPitchMode("live");
    const el = document.getElementById("my-squad-pitch");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const horizonLabel =
    horizon === "next3" ? `GW ${nextGw}–${nextGw + 2}` : `GW ${nextGw}`;

  const analysis = useMemo(() => {
    if (!teamData) return null;

    const playerById = new Map<number, Player>();
    for (const p of players) {
      playerById.set(p.id, p);
    }

    const liveMap = teamData.live?.byElementId ?? null;

    const members: SquadMember[] = [];
    for (const pick of teamData.picks) {
      const player = playerById.get(pick.element);
      if (!player) continue;
      const role = roleMap[String(player.id)];
      const scoredNext1 = scorePlayerForFpl(player, role, "next1");
      const scoredNext3 = scorePlayerForFpl(player, role, "next3");
      const scored = horizon === "next3" ? scoredNext3 : scoredNext1;
      const status = player.fpl?.status ?? "a";
      const fallbackPts =
        status === "i" || status === "s" || status === "u"
          ? 0
          : Number((player.fpl?.ep_next ?? 0).toFixed(1));

      const next1Pts = scoredNext1 ? scoredNext1.projectedPts : fallbackPts;
      const next3Pts = scoredNext3 ? scoredNext3.projectedPts : fallbackPts;

      members.push({
        pick,
        player,
        scored,
        projectedPts: scored ? scored.projectedPts : fallbackPts,
        next1Pts,
        next3Pts,
        isStarter: pick.position <= 11,
        status,
        nextFixture:
          scoredNext1?.nextFixture ?? player.fpl?.next_fixtures?.[0] ?? null,
        liveStat: liveMap ? (liveMap[pick.element] ?? null) : null,
      });
    }

    const starters = members.filter((m) => m.isStarter);
    const bench = members
      .filter((m) => !m.isStarter)
      .sort((a, b) => a.pick.position - b.pick.position);

    const gk = starters.filter((m) => m.player.position === "GK");
    const def = starters.filter((m) => m.player.position === "DEF");
    const mid = starters.filter((m) => m.player.position === "MID");
    const fwd = starters.filter((m) => m.player.position === "FWD");

    const currentCaptain = starters.find((m) => m.pick.is_captain) ?? null;

    const attackingStarters = starters.filter(
      (m) => m.player.position === "MID" || m.player.position === "FWD"
    );
    const outfieldStarters = starters.filter((m) => m.player.position !== "GK");

    const bestCaptain =
      [...(outfieldStarters.length > 0 ? outfieldStarters : starters)].sort(
        (a, b) => b.projectedPts - a.projectedPts
      )[0] ?? null;

    const bestNext1TcCandidate =
      [...(attackingStarters.length > 0 ? attackingStarters : starters)].sort(
        (a, b) => b.next1Pts - a.next1Pts
      )[0] ?? null;

    const startingProjected =
      Math.round(
        (starters.reduce((s, m) => s + m.projectedPts, 0) +
          (currentCaptain?.projectedPts ?? 0)) *
          10
      ) / 10;

    const xiNext1Xp =
      Math.round(
        (starters.reduce((s, m) => s + m.next1Pts, 0) +
          (currentCaptain?.next1Pts ?? bestNext1TcCandidate?.next1Pts ?? 0)) *
          10
      ) / 10;

    const xiNext3AvgXp =
      Math.round(
        (starters.reduce((s, m) => s + m.next3Pts, 0) +
          (currentCaptain?.next3Pts ?? bestNext1TcCandidate?.next3Pts ?? 0)) *
          10
      ) / 10;

    const benchProjected =
      Math.round(bench.reduce((s, m) => s + m.projectedPts, 0) * 10) / 10;

    const benchNext1Xp =
      Math.round(bench.reduce((s, m) => s + m.next1Pts, 0) * 10) / 10;

    const benchFitCount = bench.filter(
      (b) => b.status === "a" && b.player.minutes >= 300
    ).length;

    const flaggedStarters = starters.filter((m) => m.status !== "a");
    const toughStarters = starters.filter(
      (m) => m.status === "a" && (m.nextFixture?.fdr ?? 3) >= 4
    );
    const weakStartersCount = starters.filter((m) => m.next1Pts < 3.0).length;

    const chipAdvice = evaluateFplChips({
      targetGw: nextGw,
      chipsUsed: teamData.chipsUsed ?? [],
      xiNext1Xp,
      xiNext3AvgXp,
      benchNext1Xp,
      benchFitCount,
      flaggedStartersCount: flaggedStarters.length,
      toughStartersCount: toughStarters.length,
      weakStartersCount,
      bestCaptain: bestNext1TcCandidate
        ? {
            name:
              bestNext1TcCandidate.player.web_name ||
              bestNext1TcCandidate.player.name,
            xp: bestNext1TcCandidate.next1Pts,
            status: bestNext1TcCandidate.status,
            fdr: bestNext1TcCandidate.nextFixture?.fdr ?? 3,
            isHome: bestNext1TcCandidate.nextFixture?.is_home ?? false,
          }
        : null,
    });

    const benchSwaps: Array<{
      starter: SquadMember;
      benchPlayer: SquadMember;
      gain: number;
    }> = [];
    const benchSwapByStarterId = new Map<
      number,
      { name: string; gain: number }
    >();
    const usedStarterIds = new Set<number>();
    const fitBenchSorted = [...bench]
      .filter((b) => b.status === "a")
      .sort((a, b) => b.projectedPts - a.projectedPts);

    for (const b of fitBenchSorted) {
      const samePosStarters = starters
        .filter(
          (s) =>
            s.player.position === b.player.position &&
            !usedStarterIds.has(s.player.id)
        )
        .sort((a, c) => a.projectedPts - c.projectedPts);
      const weakest = samePosStarters[0];
      if (weakest && b.projectedPts - weakest.projectedPts >= 0.4) {
        const gain = Math.round((b.projectedPts - weakest.projectedPts) * 10) / 10;
        usedStarterIds.add(weakest.player.id);
        benchSwaps.push({
          starter: weakest,
          benchPlayer: b,
          gain,
        });
        benchSwapByStarterId.set(weakest.player.id, {
          name: b.player.web_name || b.player.name,
          gain,
        });
      }
    }

    const squadIds = new Set(members.map((m) => m.player.id));
    const clubCounts = new Map<string, number>();
    for (const m of members) {
      clubCounts.set(m.player.team, (clubCounts.get(m.player.team) ?? 0) + 1);
    }

    const allScored: ScoredFplPlayer[] = [];
    for (const p of players) {
      if (squadIds.has(p.id)) continue;
      const sc = scorePlayerForFpl(p, roleMap[String(p.id)], horizon);
      if (sc) allScored.push(sc);
    }
    allScored.sort((a, b) => b.projectedPts - a.projectedPts);

    const allPlans: TransferPlan[] = starters
      .map((outMember) => {
        const outPrice = outMember.player.fpl?.price ?? 0;
        const maxBudget = Math.round((outPrice + teamData.bank) * 10) / 10;

        const candidates = allScored
          .filter((cand) => {
            if (cand.player.position !== outMember.player.position) return false;
            const cPrice = cand.player.fpl?.price ?? 99;
            if (cPrice > maxBudget + 0.001) return false;
            const currentClubCount =
              (clubCounts.get(cand.player.team) ?? 0) -
              (cand.player.team === outMember.player.team ? 1 : 0);
            if (currentClubCount >= 3) return false;
            return cand.projectedPts > outMember.projectedPts + 0.3;
          })
          .slice(0, 3)
          .map((cand) => ({
            scored: cand,
            gain:
              Math.round((cand.projectedPts - outMember.projectedPts) * 10) / 10,
            remainingBank:
              Math.round((maxBudget - (cand.player.fpl?.price ?? 0)) * 10) / 10,
          }));

        const reasonTag =
          outMember.status === "s"
            ? "Suspended"
            : outMember.status === "i"
              ? "Injured"
              : outMember.status === "d"
                ? "Doubtful"
                : outMember.status !== "a"
                  ? "Unavailable"
                  : (outMember.nextFixture?.fdr ?? 3) >= 4
                    ? `Tough Fixture (FDR ${outMember.nextFixture?.fdr})`
                    : "Upgradeable Starter";

        const freeBenchAlt = benchSwapByStarterId.get(outMember.player.id) ?? null;

        return {
          outMember,
          maxBudget,
          reasonTag,
          bestGain: candidates[0]?.gain ?? 0,
          freeBenchAlt,
          candidates,
        };
      })
      .filter((plan) => plan.candidates.length > 0)
      .sort((a, b) => {
        const aFlag = a.outMember.status !== "a" ? 0 : 1;
        const bFlag = b.outMember.status !== "a" ? 0 : 1;
        if (aFlag !== bFlag) return aFlag - bFlag;

        const aBeatenByBench =
          a.freeBenchAlt !== null && a.freeBenchAlt.gain >= a.bestGain ? 1 : 0;
        const bBeatenByBench =
          b.freeBenchAlt !== null && b.freeBenchAlt.gain >= b.bestGain ? 1 : 0;
        if (aBeatenByBench !== bBeatenByBench) {
          return aBeatenByBench - bBeatenByBench;
        }
        return b.bestGain - a.bestGain;
      });

    const transferPlans = allPlans.slice(0, 3);
    const topPlan = transferPlans[0] ?? null;
    const topCand = topPlan?.candidates[0] ?? null;
    const topBenchSwap = benchSwaps[0] ?? null;

    let verdict: WeeklyVerdict;
    if (
      flaggedStarters.length >= 4 ||
      (startingProjected < 45 && flaggedStarters.length >= 2) ||
      weakStartersCount >= 6
    ) {
      verdict = {
        badge: "Squad Rebuild Alert",
        headline: `${flaggedStarters.length} flagged & ${weakStartersCount} low-projected starters (${startingProjected.toFixed(1)} xP)`,
        detail: `Too many fires to fix with 1 free transfer for ${horizonLabel}. Check the Smart Chip Advisor above or prioritize the #1 highest-gain swap.`,
        tone: "rose",
        showOptimalCta: true,
      };
    } else if (
      flaggedStarters.length === 0 &&
      topBenchSwap &&
      (!topPlan || topBenchSwap.gain >= topPlan.bestGain)
    ) {
      verdict = {
        badge: "Free Lineup Upgrade",
        headline: `Start ${topBenchSwap.benchPlayer.player.web_name} over ${topBenchSwap.starter.player.web_name} (+${topBenchSwap.gain.toFixed(1)} xP free)`,
        detail: `Your best move for ${horizonLabel} is already on your bench — make this free lineup swap before spending a transfer.`,
        tone: "sky",
      };
    } else if (
      flaggedStarters.length === 0 &&
      (!topPlan || topPlan.bestGain < 1.5)
    ) {
      verdict = {
        badge: "Roll Free Transfer",
        headline: `11/11 fit · No urgent upgrade available`,
        detail: topPlan
          ? `Best same-position upgrade adds only +${topPlan.bestGain.toFixed(1)} xP for ${horizonLabel}. Banking your free transfer is the highest-EV play.`
          : `Your Starting XI is well set for ${horizonLabel}. Banking your free transfer is the highest-EV play.`,
        tone: "emerald",
      };
    } else if (topPlan && topCand) {
      verdict = {
        badge: "Priority Transfer",
        headline: `Top move: ${topPlan.outMember.player.web_name} → ${topCand.scored.player.web_name} (+${topCand.gain.toFixed(1)} xP)`,
        detail: `Highest single-transfer impact within your £${teamData.bank.toFixed(1)}m bank (${topPlan.reasonTag}; leaves £${topCand.remainingBank.toFixed(1)}m ITB).`,
        tone: flaggedStarters.length > 0 ? "amber" : "emerald",
      };
    } else {
      verdict = {
        badge: "Hold Squad",
        headline: `Projected ${startingProjected.toFixed(1)} xP for ${horizonLabel}`,
        detail: `Check Smart Chip Advisor, Captaincy Audit, and Bench vs. Starters below before the Gameweek deadline.`,
        tone: "emerald",
      };
    }

    return {
      gk,
      def,
      mid,
      fwd,
      bench,
      startingProjected,
      benchProjected,
      currentCaptain,
      bestCaptain,
      flaggedStarters,
      toughStarters,
      benchSwaps,
      transferPlans,
      verdict,
      chipAdvice,
    };
  }, [teamData, players, roleMap, horizon, horizonLabel, nextGw]);

  const liveSummary = teamData?.live ?? null;

  return (
    <div className="space-y-6">
      {/* Team ID Import Card */}
      <section className="rounded-3xl border border-emerald-500/25 bg-slate-900/70 p-5 sm:p-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-400">
              Zero-Login Squad Import
            </p>
            <h2 className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
              My FPL Team Analyzer
            </h2>
            <p className="mt-1 text-xs text-slate-400 sm:text-sm">
              Enter your public numeric FPL Team ID to track live GW points,
              auto-detect available chips, and find budget-fitting upgrades for{" "}
              <strong className="text-slate-200">{horizonLabel}</strong>.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchTeam(teamIdInput);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              inputMode="numeric"
              value={teamIdInput}
              onChange={(e) => setTeamIdInput(e.target.value)}
              placeholder="Enter FPL Team ID..."
              className="w-44 rounded-xl border border-white/15 bg-slate-950/90 px-3.5 py-2.5 text-sm font-semibold tabular-nums text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none sm:w-52"
            />
            <button
              type="submit"
              disabled={loading}
              className="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60 sm:text-sm"
            >
              {loading ? "Loading..." : "Analyze Squad"}
            </button>
            {teamData && (
              <>
                <button
                  type="button"
                  onClick={scrollToRivalSpy}
                  className="cursor-pointer rounded-xl border border-sky-500/40 bg-sky-500/15 px-3 py-2.5 text-xs font-bold text-sky-300 transition hover:bg-sky-500/25"
                >
                  ⚔️ Rival Spy
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs font-semibold text-slate-300 hover:bg-white/[0.08]"
                >
                  Clear
                </button>
              </>
            )}
          </form>
        </div>

        <p className="mt-3 text-[11px] text-slate-400">
          How to find your ID: open Points on{" "}
          <span className="font-mono text-slate-300">
            fantasy.premierleague.com/entry/
            <strong className="text-emerald-300">YOUR_ID</strong>/event/...
          </span>{" "}
          (Using the PL mobile app? Sign in once in your browser to copy it —
          FIP remembers your ID automatically.)
        </p>

        {error && (
          <div className="mt-3 rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-200">
            {error}
          </div>
        )}
      </section>

      {teamData && analysis && (
        <>
          {/* Smart Chip Advisor Card (Auto-Detected from Official FPL History) */}
          <section
            className={`rounded-2xl border p-4 sm:p-5 ${
              analysis.chipAdvice.verdictTier === "USE NOW"
                ? "border-emerald-500/40 bg-emerald-500/10"
                : analysis.chipAdvice.verdictTier === "STRONG WINDOW"
                  ? "border-amber-500/35 bg-amber-500/10"
                  : "border-white/[0.08] bg-slate-900/65"
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-400">
                  Smart Chip Advisor · GW {nextGw}
                </span>
                <span className="rounded-md border border-white/10 bg-slate-950/60 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                  Half {analysis.chipAdvice.half} ·{" "}
                  {analysis.chipAdvice.gwsLeftInHalf} GW
                  {analysis.chipAdvice.gwsLeftInHalf === 1 ? "" : "s"} until GW{" "}
                  {analysis.chipAdvice.windowEndGw} reset
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {analysis.chipAdvice.chips.map((c) => (
                  <span
                    key={c.key}
                    title={
                      c.status === "used"
                        ? `${c.label}: Used in GW ${c.usedGw}`
                        : c.status === "blocked"
                          ? c.blockReason ?? `${c.label}: Unavailable`
                          : `${c.label}: Available (GW ${nextGw} Signal ${c.score}/100)`
                    }
                    className={`rounded-lg border px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                      c.status === "available"
                        ? analysis.chipAdvice.recommended?.key === c.key
                          ? "border-emerald-400/60 bg-emerald-500/25 text-emerald-200"
                          : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                        : c.status === "blocked"
                          ? "border-amber-500/35 bg-amber-500/10 text-amber-300"
                          : "border-white/10 bg-slate-950/50 text-slate-500 line-through"
                    }`}
                  >
                    {c.shortLabel}
                    {c.status === "used"
                      ? ` GW${c.usedGw}`
                      : c.status === "blocked"
                        ? " Lock"
                        : ` ${c.score}`}
                  </span>
                ))}
              </div>
            </div>

            {analysis.chipAdvice.urgencyBanner && (
              <div className="mt-3 rounded-xl border border-amber-500/35 bg-amber-500/15 px-3 py-2 text-[11px] font-medium leading-relaxed text-amber-200">
                {analysis.chipAdvice.urgencyBanner}
              </div>
            )}

            <div className="mt-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0">
                {analysis.chipAdvice.recommended ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[10px] font-black uppercase tracking-wider tabular-nums ${
                          analysis.chipAdvice.recommended.tier === "USE NOW"
                            ? "border-emerald-400/50 bg-emerald-500/25 text-emerald-200"
                            : "border-amber-400/50 bg-amber-500/20 text-amber-200"
                        }`}
                      >
                        {analysis.chipAdvice.recommended.tier} ·{" "}
                        {analysis.chipAdvice.recommended.score}/100
                      </span>
                      <span className="text-sm font-extrabold text-white">
                        {analysis.chipAdvice.recommended.headline}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {analysis.chipAdvice.recommended.reason}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Rule: {analysis.chipAdvice.recommended.ruleNote}
                    </p>
                  </>
                ) : (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md border border-slate-500/40 bg-slate-800/80 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-slate-200">
                        HOLD CHIPS
                      </span>
                      <span className="text-sm font-extrabold text-white">
                        {analysis.chipAdvice.availableCount === 0
                          ? `All Half ${analysis.chipAdvice.half} chips already used`
                          : `No standout chip trigger in GW ${nextGw}`}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">
                      {analysis.chipAdvice.availableCount === 0
                        ? `Your fresh set of 4 chips unlocks in GW ${analysis.chipAdvice.half === 1 ? 20 : "next season"}.`
                        : `You have ${analysis.chipAdvice.availableCount} chip${
                            analysis.chipAdvice.availableCount === 1 ? "" : "s"
                          } remaining with ${analysis.chipAdvice.gwsLeftInHalf} GWs before the GW ${
                            analysis.chipAdvice.windowEndGw
                          } reset. Saving ${
                            analysis.chipAdvice.availableCount === 1
                              ? "it"
                              : "them"
                          } for a higher-upside week is the disciplined play.`}
                    </p>
                  </>
                )}
              </div>

              {analysis.chipAdvice.recommended &&
                (analysis.chipAdvice.recommended.key === "wildcard" ||
                  analysis.chipAdvice.recommended.key === "freehit") &&
                onOpenOptimalXI && (
                  <button
                    type="button"
                    onClick={onOpenOptimalXI}
                    className="shrink-0 cursor-pointer rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                  >
                    View Optimal XI →
                  </button>
                )}
            </div>
          </section>

          {/* Weekly Action Verdict Banner */}
          {(() => {
            const toneCls = verdictToneClass(analysis.verdict.tone);
            return (
              <section
                className={`flex flex-col justify-between gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center ${toneCls.wrap}`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`rounded-md border px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${toneCls.badge}`}
                    >
                      {analysis.verdict.badge}
                    </span>
                    <span className="text-sm font-extrabold text-white">
                      {analysis.verdict.headline}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    {analysis.verdict.detail}
                  </p>
                </div>

                {analysis.verdict.showOptimalCta && onOpenOptimalXI && (
                  <button
                    type="button"
                    onClick={onOpenOptimalXI}
                    className="shrink-0 cursor-pointer rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
                  >
                    View Optimal XI →
                  </button>
                )}
              </section>
            );
          })()}

          {/* Manager KPI Strip */}
          <section
            className={`grid grid-cols-2 gap-3 ${
              liveSummary ? "sm:grid-cols-3 lg:grid-cols-5" : "sm:grid-cols-4"
            }`}
          >
            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5">
              <div className="truncate text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                {teamData.managerName}
              </div>
              <div className="mt-1 truncate text-base font-extrabold text-white sm:text-lg">
                {teamData.teamName}
              </div>
              <div className="mt-0.5 text-[11px] tabular-nums text-slate-400">
                OR:{" "}
                <strong className="text-slate-200">
                  {teamData.overallRank
                    ? `#${teamData.overallRank.toLocaleString("en-US")}`
                    : "—"}
                </strong>{" "}
                · {teamData.overallPoints.toLocaleString("en-US")} pts
              </div>
            </div>

            {/* Live / Final GW Points KPI Card */}
            {liveSummary && (
              <button
                type="button"
                onClick={jumpToLivePitch}
                title="Click to inspect player-by-player GW points on the pitch"
                className="cursor-pointer rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3.5 text-left transition hover:border-sky-400/60"
              >
                <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                  {liveSummary.isLive && (
                    <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                  )}
                  GW {liveSummary.gw}{" "}
                  {liveSummary.isLive ? "Live Pts" : "Final Pts"}
                </div>
                <div className="mt-1 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-xl font-extrabold text-sky-300">
                    {liveSummary.netPoints} pts
                  </span>
                  {liveSummary.transferCost > 0 && (
                    <span className="rounded border border-rose-500/40 bg-rose-500/15 px-1 py-0.2 text-[9px] font-bold text-rose-300">
                      -{liveSummary.transferCost} hit
                    </span>
                  )}
                </div>
                <div className="mt-0.5 text-[11px] font-semibold tabular-nums text-sky-300">
                  {liveSummary.playersPlayed}/{liveSummary.activeSquadSize}{" "}
                  played · Bench: {liveSummary.benchPoints}
                </div>
              </button>
            )}

            <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                {horizon === "next3" ? "Avg XI xP / GW" : `GW ${nextGw} XI xP`}
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-emerald-300">
                {analysis.startingProjected.toFixed(1)} pts
              </div>
              <div className="mt-0.5 text-[11px] font-semibold tabular-nums text-emerald-300">
                Bench: {analysis.benchProjected.toFixed(1)} pts
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Bank / Value
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-amber-300">
                £{teamData.bank.toFixed(1)}m
              </div>
              <div className="mt-0.5 text-[11px] tabular-nums text-slate-400">
                Squad Value: £{teamData.squadValue.toFixed(1)}m
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Starting XI Health
              </div>
              <div
                className={`mt-1 text-xl font-extrabold ${
                  analysis.flaggedStarters.length === 0
                    ? "text-emerald-300"
                    : "text-rose-300"
                }`}
              >
                {analysis.flaggedStarters.length === 0
                  ? "11/11 Fit"
                  : `${analysis.flaggedStarters.length} Flagged`}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                {analysis.toughStarters.length} tough fixture
                {analysis.toughStarters.length === 1 ? "" : "s"} (FDR 4+)
              </div>
            </div>
          </section>

          {/* Smart Actionable Insights */}
          <section className="grid gap-3 md:grid-cols-3">
            {/* Captaincy Check */}
            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                Captaincy Audit
              </div>
              {analysis.currentCaptain && analysis.bestCaptain ? (
                analysis.bestCaptain.player.id ===
                  analysis.currentCaptain.player.id ||
                analysis.bestCaptain.projectedPts -
                  analysis.currentCaptain.projectedPts <
                  0.4 ? (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Your captain{" "}
                    <strong className="text-white">
                      {analysis.currentCaptain.player.web_name}
                    </strong>{" "}
                    ({(analysis.currentCaptain.projectedPts * 2).toFixed(1)}p
                    2×) is already optimal for {horizonLabel}.
                  </p>
                ) : (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Consider switching armband from{" "}
                    <strong className="text-slate-200">
                      {analysis.currentCaptain.player.web_name}
                    </strong>{" "}
                    ({analysis.currentCaptain.projectedPts.toFixed(1)}p base) to{" "}
                    <strong className="text-emerald-300">
                      {analysis.bestCaptain.player.web_name}
                    </strong>{" "}
                    ({analysis.bestCaptain.projectedPts.toFixed(1)}p base) for{" "}
                    <strong className="text-emerald-300">
                      +
                      {(
                        analysis.bestCaptain.projectedPts -
                        analysis.currentCaptain.projectedPts
                      ).toFixed(1)}{" "}
                      xP
                    </strong>
                    .
                  </p>
                )
              ) : (
                <p className="mt-1.5 text-xs text-slate-400">
                  Captaincy data unavailable.
                </p>
              )}
            </div>

            {/* Bench Check */}
            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-400">
                Bench vs. Starters
              </div>
              {analysis.benchSwaps.length === 0 ? (
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  No stronger same-position player is sitting on your bench for{" "}
                  {horizonLabel}.
                </p>
              ) : (
                <div className="mt-1.5 space-y-1 text-xs text-slate-300">
                  {analysis.benchSwaps.slice(0, 2).map((sw) => (
                    <p key={sw.benchPlayer.player.id}>
                      Start{" "}
                      <strong className="text-emerald-300">
                        {sw.benchPlayer.player.web_name}
                      </strong>{" "}
                      over{" "}
                      <strong className="text-slate-200">
                        {sw.starter.player.web_name}
                      </strong>{" "}
                      (
                      <strong className="text-emerald-300">
                        +{sw.gain.toFixed(1)} xP
                      </strong>
                      )
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Flagged / Tough Fixture Alert */}
            <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-4">
              <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                Flags &amp; Tough Fixtures
              </div>
              {analysis.flaggedStarters.length === 0 &&
              analysis.toughStarters.length === 0 ? (
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  All 11 starters are available with favorable or neutral next
                  fixtures.
                </p>
              ) : (
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {analysis.flaggedStarters.map((m) => (
                    <span
                      key={m.player.id}
                      className="rounded-md border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-semibold text-rose-200"
                    >
                      {m.player.web_name} ({m.status.toUpperCase()})
                    </span>
                  ))}
                  {analysis.toughStarters.map((m) => (
                    <span
                      key={m.player.id}
                      className="rounded-md border border-amber-500/35 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-200"
                    >
                      {m.player.web_name} vs {m.nextFixture?.opp}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </section>

          {/* Visual Pitch: My Starting XI + Bench (Next GW xP vs Live GW Points) */}
          <section
            id="my-squad-pitch"
            className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-gradient-to-b from-emerald-950/60 via-slate-900/90 to-emerald-950/50 px-2 py-4 sm:p-6"
          >
            {/* Pitch Mode Header & Toggle */}
            <div className="relative z-10 mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3 px-1">
              <div className="flex flex-wrap items-center gap-2">
                {pitchMode === "live" && liveSummary ? (
                  <>
                    <span className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider" style={{ color: "#f8fafc" }}>
                      {liveSummary.isLive && (
                        <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                      )}
                      GW {liveSummary.gw}{" "}
                      {liveSummary.isLive ? "Live Points" : "Final Points"}
                    </span>
                    <span className="rounded-md border border-white/10 bg-slate-950/70 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-200">
                      {liveSummary.netPoints} pts · {liveSummary.playersPlayed}/
                      {liveSummary.activeSquadSize} played
                      {liveSummary.fixturesTotal > 0
                        ? ` · ${liveSummary.fixturesFinished}/${liveSummary.fixturesTotal} FT`
                        : ""}
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-xs font-extrabold uppercase tracking-wider" style={{ color: "#f8fafc" }}>
                      {horizonLabel} Projected XI
                    </span>
                    <span className="rounded-md border border-white/10 bg-slate-950/70 px-2 py-0.5 text-[10px] font-bold tabular-nums text-slate-200">
                      {analysis.startingProjected.toFixed(1)} xP
                    </span>
                  </>
                )}

                {teamData.activeChip &&
                  ACTIVE_CHIP_LABELS[teamData.activeChip] && (
                    <span className="rounded-md border border-amber-400/45 bg-amber-500/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                      {ACTIVE_CHIP_LABELS[teamData.activeChip]}
                    </span>
                  )}
              </div>

              {liveSummary && (
                <div className="inline-flex rounded-xl border border-white/10 bg-slate-950/80 p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setPitchMode("xp")}
                    className={`cursor-pointer rounded-lg px-2.5 py-1 transition ${
                      pitchMode === "xp"
                        ? "bg-emerald-500 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    GW {nextGw} xP
                  </button>
                  <button
                    type="button"
                    onClick={() => setPitchMode("live")}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 transition ${
                      pitchMode === "live"
                        ? "bg-sky-400 text-slate-950"
                        : "text-slate-300 hover:text-white"
                    }`}
                  >
                    {liveSummary.isLive && (
                      <span
                        className={`inline-block h-1.5 w-1.5 rounded-full ${
                          pitchMode === "live"
                            ? "bg-slate-950"
                            : "bg-emerald-400 animate-pulse"
                        }`}
                      />
                    )}
                    GW {liveSummary.gw}{" "}
                    {liveSummary.isLive ? "Live" : "Points"}
                  </button>
                </div>
              )}
            </div>

            <div className="relative z-10 flex flex-col gap-3.5 sm:gap-5">
              {[analysis.gk, analysis.def, analysis.mid, analysis.fwd].map(
                (row, rIdx) => (
                  <div
                    key={rIdx}
                    className="flex flex-nowrap items-stretch justify-center gap-1 sm:gap-3"
                  >
                    {row.map((member) => (
                      <SquadPitchCard
                        key={member.player.id}
                        member={member}
                        rowSize={row.length}
                        pitchMode={pitchMode}
                        isGwFinished={liveSummary?.isFinished ?? false}
                      />
                    ))}
                  </div>
                )
              )}

              {/* Bench Row */}
              <div className="mt-2 border-t border-white/10 pt-3.5">
                <div className="mb-2.5 text-center text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
                  Substitutes Bench
                  {pitchMode === "live" && liveSummary
                    ? ` · ${liveSummary.benchPoints} pts`
                    : ""}
                </div>
                <div className="flex flex-nowrap items-stretch justify-center gap-1.5 sm:gap-3">
                  {analysis.bench.map((member, idx) => (
                    <SquadPitchCard
                      key={member.player.id}
                      member={member}
                      rowSize={4}
                      benchLabel={idx === 0 ? "GK" : `Sub ${idx}`}
                      pitchMode={pitchMode}
                      isGwFinished={liveSummary?.isFinished ?? false}
                    />
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* Budget-Constrained Transfer Suggestions (Ranked by Highest +xP Impact) */}
          <section className="space-y-3">
            <div>
              <h3 className="text-lg font-extrabold text-white">
                Smart Transfer Upgrades ({horizonLabel})
              </h3>
              <p className="text-xs text-slate-400">
                Prioritized by highest +xP impact within your £
                {teamData.bank.toFixed(1)}m bank, same-position slot, and Max 3
                players per club.
              </p>
            </div>

            {analysis.transferPlans.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-5 text-sm text-slate-300">
                Your Starting XI is already very well optimized for{" "}
                {horizonLabel} — consider rolling your free transfer!
              </div>
            ) : (
              <div className="grid gap-4 lg:grid-cols-3">
                {analysis.transferPlans.map((plan, idx) => {
                  const outAccent = getClubAccent(plan.outMember.player.team);
                  return (
                    <div
                      key={plan.outMember.player.id}
                      className="rounded-2xl border border-white/[0.08] bg-slate-900/65 p-4"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] pb-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-black text-emerald-300">
                              #{idx + 1} Priority
                            </span>
                            <span className="rounded border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-200">
                              SELL · {plan.reasonTag}
                            </span>
                          </div>
                          <div className="mt-1.5 flex items-center gap-2">
                            <span
                              className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${outAccent.badge}`}
                            >
                              {plan.outMember.player.position}
                            </span>
                            <Link
                              href={`/players/${plan.outMember.player.id}`}
                              className="truncate text-sm font-bold text-white hover:text-emerald-300"
                            >
                              {plan.outMember.player.web_name}
                            </Link>
                          </div>
                        </div>
                        <div className="shrink-0 text-right tabular-nums">
                          <div className="text-xs font-bold text-slate-300">
                            {plan.outMember.projectedPts.toFixed(1)} xP
                          </div>
                          <div className="text-[11px] text-amber-300">
                            Max £{plan.maxBudget.toFixed(1)}m
                          </div>
                        </div>
                      </div>

                      {plan.freeBenchAlt &&
                        plan.freeBenchAlt.gain >= plan.bestGain && (
                          <div className="mt-2.5 rounded-lg border border-sky-500/30 bg-sky-500/10 px-2.5 py-1.5 text-[10px] font-semibold text-sky-300">
                            Tip: Start {plan.freeBenchAlt.name} from bench first
                            (+{plan.freeBenchAlt.gain.toFixed(1)} xP free).
                          </div>
                        )}

                      <div className="mt-3 space-y-2.5">
                        {plan.candidates.map((cand) => (
                          <Link
                            key={cand.scored.player.id}
                            href={`/players/${cand.scored.player.id}`}
                            className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.06] bg-slate-950/70 p-2.5 transition hover:border-emerald-500/40"
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <PlayerAvatar
                                id={cand.scored.player.id}
                                name={cand.scored.player.name}
                                team={cand.scored.player.team}
                                size="sm"
                              />
                              <div className="min-w-0">
                                <div className="truncate text-xs font-bold text-white">
                                  {cand.scored.player.web_name}
                                </div>
                                <div className="truncate text-[10px] text-slate-400">
                                  {cand.scored.player.team} · £
                                  {(cand.scored.player.fpl?.price ?? 0).toFixed(
                                    1
                                  )}
                                  m
                                  {cand.scored.nextFixture
                                    ? ` · ${cand.scored.nextFixture.opp}(${cand.scored.nextFixture.is_home ? "H" : "A"})`
                                    : ""}
                                </div>
                              </div>
                            </div>

                            <div className="shrink-0 text-right tabular-nums">
                              <div className="text-xs font-extrabold text-emerald-300">
                                +{cand.gain.toFixed(1)} xP
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {cand.scored.projectedPts.toFixed(1)}p · £
                                {cand.remainingBank.toFixed(1)}m left
                              </div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Mini-League Rival Spy */}
          <RivalSpyPanel
            myTeam={teamData}
            myStartingProjected={analysis.startingProjected}
            players={players}
            roleMap={roleMap}
            nextGw={nextGw}
            horizon={horizon}
          />
        </>
      )}
    </div>
  );
}