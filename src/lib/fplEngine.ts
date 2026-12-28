import type { NextFixture, Player, RoleMetric } from "@/lib/seasonData";

export type FplPos = "GK" | "DEF" | "MID" | "FWD";
export type PlannerMode = "free_hit" | "budget";
export type HorizonMode = "next1" | "next3";

export interface ScoredFplPlayer {
  player: Player;
  role?: RoleMetric;
  projectedPts: number;
  fdlScore: number;
  matchupFactor: number;
  nextFixture: NextFixture | null;
  fixtures: NextFixture[];
  reasons: string[];
}

export interface BestXIResult {
  formation: string;
  totalCost: number;
  totalProjected: number;
  captainId: number;
  viceCaptainId: number;
  gk: ScoredFplPlayer[];
  def: ScoredFplPlayer[];
  mid: ScoredFplPlayer[];
  fwd: ScoredFplPlayer[];
}

export interface FplPlannerOutput {
  nextGw: number;
  bestXI: BestXIResult;
  byPosition: Record<FplPos, ScoredFplPlayer[]>;
  captains: ScoredFplPlayer[];
  differentials: ScoredFplPlayer[];
}

const VALID_FORMATIONS: Array<[number, number, number]> = [
  [3, 4, 3],
  [3, 5, 2],
  [4, 4, 2],
  [4, 3, 3],
  [4, 5, 1],
  [5, 3, 2],
  [5, 4, 1],
];

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function r1(n: number): number {
  return Math.round(n * 10) / 10;
}

function computeSingleFixtureMultiplier(pos: FplPos, fx: NextFixture): number {
  let mult = fx.is_home ? 1.05 : 0.95;

  // Stronger FDR impact for GK/DEF facing elite attacks (FDR 4-5)
  const fdrWeight = pos === "GK" || pos === "DEF" ? 0.095 : 0.065;
  const fdrShift = (3 - fx.fdr) * fdrWeight;
  mult += fdrShift;

  const oppPts5 = fx.opp_pts5 ?? 7;
  const oppGa5 = fx.opp_ga5 ?? 6.5;
  const oppGf5 = fx.opp_gf5 ?? 6.5;

  const oppSlumpBonus = clamp((7 - oppPts5) * 0.01, -0.06, 0.07);

  if (pos === "MID" || pos === "FWD") {
    const leakyBonus = clamp((oppGa5 - 6.5) * 0.02, -0.1, 0.12);
    mult += leakyBonus + oppSlumpBonus;
  } else {
    const bluntBonus = clamp((6.5 - oppGf5) * 0.024, -0.12, 0.12);
    mult += bluntBonus + oppSlumpBonus * 0.6;
  }

  if (pos === "GK") return clamp(mult, 0.68, 1.18);
  if (pos === "DEF") return clamp(mult, 0.68, 1.2);
  return clamp(mult, 0.74, 1.22);
}

export function scorePlayerForFpl(
  player: Player,
  role: RoleMetric | undefined,
  horizon: HorizonMode
): ScoredFplPlayer | null {
  const fpl = player.fpl;
  if (!fpl) return null;

  if (fpl.status !== "a") return null;
  if (player.minutes < 450) return null;

  const fixtures = fpl.next_fixtures ?? [];
  const nextFixture = fixtures[0] ?? null;
  if (!nextFixture) return null;

  let matchupFactor = computeSingleFixtureMultiplier(
    player.position,
    nextFixture
  );
  if (horizon === "next3" && fixtures.length >= 2) {
    const slice = fixtures.slice(0, 3);
    const weights = [0.5, 0.3, 0.2];
    let wSum = 0;
    let totalW = 0;
    slice.forEach((fx, i) => {
      const w = weights[i] ?? 0.2;
      wSum += computeSingleFixtureMultiplier(player.position, fx) * w;
      totalW += w;
    });
    matchupFactor = wSum / totalW;
  }

  const teamPts5 = fpl.team_pts5 ?? 7;
  const teamMomentum = clamp(1 + (teamPts5 - 7) * 0.008, 0.94, 1.06);

  let underlyingPts = 2.0;
  if (player.position === "FWD") {
    underlyingPts +=
      player.per90.xg_p90 * 4.2 +
      player.per90.xa_p90 * 2.8 +
      (role?.per90.bps_p90 ?? 0) * 0.03;
  } else if (player.position === "MID") {
    underlyingPts +=
      player.per90.xg_p90 * 5.0 +
      player.per90.xa_p90 * 3.0 +
      (role?.per90.defcon_p90 ?? 0) * 0.045 +
      (role?.per90.clean_sheets_p90 ?? 0) * 0.8 +
      (role?.per90.bps_p90 ?? 0) * 0.03;
  } else if (player.position === "DEF") {
    underlyingPts +=
      (role?.per90.clean_sheets_p90 ?? 0) * 3.8 +
      (role?.per90.defcon_p90 ?? 0) * 0.09 +
      player.per90.xgi_p90 * 3.5 +
      Math.max(0, 1.4 - (role?.per90.xgc_p90 ?? 1.4)) * 0.9 +
      (role?.per90.bps_p90 ?? 0) * 0.03;
  } else {
    // Calibrated GK model: exact FPL save weight (~1/3 pt per save) + xGC conceded penalty
    const xgcPenalty = Math.max(0, (role?.per90.xgc_p90 ?? 1.35) - 0.9) * 0.85;
    underlyingPts +=
      (role?.per90.clean_sheets_p90 ?? 0) * 3.6 +
      (role?.per90.saves_p90 ?? 0) * 0.32 +
      clamp(role?.per90.goals_prevented_p90 ?? 0, -0.5, 0.5) * 0.85 +
      (role?.per90.bps_p90 ?? 0) * 0.025 -
      xgcPenalty;
  }

  const rawForm = fpl.form > 0 ? fpl.form : fpl.points_per_game;
  // Dampen short-term form spikes so 3-match hot streaks don't overpower season-long elite underlying output
  const dampedOutfieldForm =
    rawForm > 6.5 ? 6.5 + (rawForm - 6.5) * 0.5 : rawForm;
  const formSignal =
    player.position === "GK" ? Math.min(rawForm, 5.5) : dampedOutfieldForm;

  const epSignal =
    player.position === "GK"
      ? Math.min(fpl.ep_next > 0 ? fpl.ep_next : formSignal, 5.5)
      : fpl.ep_next > 0
        ? fpl.ep_next
        : formSignal;

  const rawBase =
    player.position === "GK"
      ? underlyingPts * 0.58 + formSignal * 0.2 + epSignal * 0.22
      : underlyingPts * 0.55 + formSignal * 0.22 + epSignal * 0.23;

  let setPieceBonus = 0;
  if (fpl.penalties_order === 1) setPieceBonus += 0.4;
  if (fpl.corners_order === 1 || fpl.freekicks_order === 1) setPieceBonus += 0.15;

  const minutesFactor = player.minutes >= 900 ? 1.0 : 0.92;

  const posMax =
    player.position === "GK" ? 5.5 : player.position === "DEF" ? 7.4 : 11.5;

  const projectedPts = r1(
    clamp(
      (rawBase + setPieceBonus) * matchupFactor * teamMomentum * minutesFactor,
      1.5,
      posMax
    )
  );

  // Always show concrete opponent L5 goal metric (GA for attackers, GF for defenders/GKs)
  const reasons: string[] = [];
  const loc = nextFixture.is_home ? "H" : "A";
  if (player.position === "MID" || player.position === "FWD") {
    const ga = nextFixture.opp_ga5;
    reasons.push(
      ga != null
        ? `vs ${nextFixture.opp} (${loc}): ${ga} GA in L5`
        : `vs ${nextFixture.opp} (${loc}) · FDR ${nextFixture.fdr}`
    );
  } else {
    const gf = nextFixture.opp_gf5;
    reasons.push(
      gf != null
        ? `vs ${nextFixture.opp} (${loc}): ${gf} GF in L5`
        : `vs ${nextFixture.opp} (${loc}) · FDR ${nextFixture.fdr}`
    );
  }

  if (fpl.form >= 5.5) {
    reasons.push(`Form ${fpl.form.toFixed(1)}`);
  }
  if (player.position === "MID" || player.position === "FWD") {
    reasons.push(`${player.per90.xgi_p90.toFixed(2)} xGI/90`);
  } else if (player.position === "DEF") {
    reasons.push(`${(role?.per90.defcon_p90 ?? 0).toFixed(1)} DefCon/90`);
  } else {
    reasons.push(`${(role?.per90.saves_p90 ?? 0).toFixed(1)} Saves/90`);
  }

  if (fpl.penalties_order === 1) reasons.push("Primary PEN");
  else if (fpl.corners_order === 1) reasons.push("Corners #1");

  return {
    player,
    role,
    projectedPts,
    fdlScore: Math.round(clamp((projectedPts / 9.5) * 100, 35, 99)),
    matchupFactor: Math.round(matchupFactor * 100) / 100,
    nextFixture,
    fixtures,
    reasons,
  };
}

function pickFormationXI(
  pools: Record<FplPos, ScoredFplPlayer[]>,
  formation: [number, number, number],
  budgetCap: number | null
): BestXIResult | null {
  const [nDef, nMid, nFwd] = formation;
  const targets: Record<FplPos, number> = {
    GK: 1,
    DEF: nDef,
    MID: nMid,
    FWD: nFwd,
  };
  const picked: Record<FplPos, ScoredFplPlayer[]> = {
    GK: [],
    DEF: [],
    MID: [],
    FWD: [],
  };
  const clubCount = new Map<string, number>();

  const canAdd = (item: ScoredFplPlayer) =>
    (clubCount.get(item.player.team) ?? 0) < 3;

  const order: FplPos[] = ["MID", "FWD", "DEF", "GK"];
  for (const pos of order) {
    for (const item of pools[pos]) {
      if (picked[pos].length >= targets[pos]) break;
      if (!canAdd(item)) continue;
      picked[pos].push(item);
      clubCount.set(
        item.player.team,
        (clubCount.get(item.player.team) ?? 0) + 1
      );
    }
    if (picked[pos].length < targets[pos]) return null;
  }

  if (budgetCap !== null) {
    const getTotalCost = () =>
      [...picked.GK, ...picked.DEF, ...picked.MID, ...picked.FWD].reduce(
        (sum, x) => sum + (x.player.fpl?.price ?? 5),
        0
      );

    let guard = 0;
    while (getTotalCost() > budgetCap && guard < 40) {
      guard++;
      const pickedIds = new Set(
        [...picked.GK, ...picked.DEF, ...picked.MID, ...picked.FWD].map(
          (x) => x.player.id
        )
      );

      let bestSwap: {
        pos: FplPos;
        idx: number;
        candidate: ScoredFplPlayer;
        lossPerMillion: number;
      } | null = null;

      for (const pos of ["DEF", "GK", "MID", "FWD"] as FplPos[]) {
        for (let idx = 0; idx < picked[pos].length; idx++) {
          const current = picked[pos][idx];
          const curPrice = current.player.fpl?.price ?? 5;

          for (const cand of pools[pos]) {
            if (pickedIds.has(cand.player.id)) continue;
            const candPrice = cand.player.fpl?.price ?? 5;
            if (candPrice >= curPrice - 0.1) continue;

            const candClubCount =
              (clubCount.get(cand.player.team) ?? 0) -
              (cand.player.team === current.player.team ? 1 : 0);
            if (candClubCount >= 3) continue;

            const saved = curPrice - candPrice;
            const ptsLoss = Math.max(
              0.05,
              current.projectedPts - cand.projectedPts
            );
            const lossPerMillion = ptsLoss / saved;

            if (!bestSwap || lossPerMillion < bestSwap.lossPerMillion) {
              bestSwap = { pos, idx, candidate: cand, lossPerMillion };
            }
          }
        }
      }

      if (!bestSwap) break;

      const oldItem = picked[bestSwap.pos][bestSwap.idx];
      clubCount.set(
        oldItem.player.team,
        (clubCount.get(oldItem.player.team) ?? 1) - 1
      );
      picked[bestSwap.pos][bestSwap.idx] = bestSwap.candidate;
      clubCount.set(
        bestSwap.candidate.player.team,
        (clubCount.get(bestSwap.candidate.player.team) ?? 0) + 1
      );
    }
  }

  const allXI = [...picked.GK, ...picked.DEF, ...picked.MID, ...picked.FWD];
  const outfieldXI = allXI.filter((x) => x.player.position !== "GK");
  const sortedByPts = [...(outfieldXI.length > 0 ? outfieldXI : allXI)].sort(
    (a, b) => b.projectedPts - a.projectedPts
  );
  const captain = sortedByPts[0];
  const viceCaptain = sortedByPts[1] ?? sortedByPts[0];

  const totalCost = r1(
    allXI.reduce((s, x) => s + (x.player.fpl?.price ?? 0), 0)
  );
  const totalProjected = r1(
    allXI.reduce((s, x) => s + x.projectedPts, 0) + (captain?.projectedPts ?? 0)
  );

  return {
    formation: `${nDef}-${nMid}-${nFwd}`,
    totalCost,
    totalProjected,
    captainId: captain.player.id,
    viceCaptainId: viceCaptain.player.id,
    gk: picked.GK,
    def: picked.DEF,
    mid: picked.MID,
    fwd: picked.FWD,
  };
}

export function buildFplPlanner(
  players: Player[],
  roleMap: Record<string, RoleMetric>,
  mode: PlannerMode = "budget",
  horizon: HorizonMode = "next1"
): FplPlannerOutput | null {
  const scored: ScoredFplPlayer[] = [];
  for (const p of players) {
    const item = scorePlayerForFpl(p, roleMap[String(p.id)], horizon);
    if (item) scored.push(item);
  }
  if (scored.length < 15) return null;

  scored.sort((a, b) => b.projectedPts - a.projectedPts);

  const byPosition: Record<FplPos, ScoredFplPlayer[]> = {
    GK: scored.filter((x) => x.player.position === "GK"),
    DEF: scored.filter((x) => x.player.position === "DEF"),
    MID: scored.filter((x) => x.player.position === "MID"),
    FWD: scored.filter((x) => x.player.position === "FWD"),
  };

  const budgetCap = mode === "budget" ? 83.0 : null;

  let bestXI: BestXIResult | null = null;
  for (const form of VALID_FORMATIONS) {
    const xi = pickFormationXI(byPosition, form, budgetCap);
    if (!xi) continue;
    if (!bestXI || xi.totalProjected > bestXI.totalProjected) {
      bestXI = xi;
    }
  }
  if (!bestXI) return null;

  const nextGw =
    scored[0]?.player.fpl?.next_gw ?? scored[0]?.nextFixture?.gw ?? 1;

  const captains = scored
    .filter((x) => x.player.position === "MID" || x.player.position === "FWD")
    .slice(0, 5);

  const differentials = scored
    .filter((x) => (x.player.fpl?.ownership ?? 100) <= 10)
    .slice(0, 6);

  return {
    nextGw,
    bestXI,
    byPosition: {
      GK: byPosition.GK.slice(0, 5),
      DEF: byPosition.DEF.slice(0, 5),
      MID: byPosition.MID.slice(0, 5),
      FWD: byPosition.FWD.slice(0, 5),
    },
    captains,
    differentials,
  };
}