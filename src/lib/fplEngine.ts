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
  let mult = fx.is_home ? 1.04 : 0.96;

  // Stronger FDR shift for GK/DEF facing elite attacks (FDR 4-5)
  const fdrWeight = pos === "GK" || pos === "DEF" ? 0.085 : 0.055;
  mult += (3 - fx.fdr) * fdrWeight;

  const oppPts5 = fx.opp_pts5 ?? 7;
  const oppGa5 = fx.opp_ga5 ?? 6.5;
  const oppGf5 = fx.opp_gf5 ?? 6.5;

  const oppSlumpBonus = clamp((7 - oppPts5) * 0.008, -0.05, 0.05);

  if (pos === "MID" || pos === "FWD") {
    const leakyBonus = clamp((oppGa5 - 6.5) * 0.016, -0.08, 0.09);
    mult += leakyBonus + oppSlumpBonus;
  } else {
    const bluntBonus = clamp((6.5 - oppGf5) * 0.02, -0.1, 0.1);
    mult += bluntBonus + oppSlumpBonus * 0.5;
  }

  if (pos === "GK") return clamp(mult, 0.72, 1.14);
  if (pos === "DEF") return clamp(mult, 0.72, 1.16);
  return clamp(mult, 0.78, 1.18);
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

  // Nailedness & expected minutes ratio based on actual season minute share
  const playedGws = Math.max(1, (fpl.next_gw ?? nextFixture.gw ?? 18) - 1);
  const seasonMinuteShare = clamp(player.minutes / (playedGws * 90), 0, 1);
  const expectedMinRatio = clamp(0.42 + seasonMinuteShare * 0.58, 0.52, 1.0);
  const appearancePts = 2.0 * clamp(0.48 + seasonMinuteShare * 0.62, 0.6, 1.0);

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
  const teamMomentum = clamp(1 + (teamPts5 - 7) * 0.006, 0.96, 1.04);

  // Component-based real FPL scoring math (no double-counting)
  let underlyingPts = appearancePts;
  const bpsP90 = role?.per90.bps_p90 ?? 0;
  const csP90 = role?.per90.clean_sheets_p90 ?? 0;
  const defconP90 = role?.per90.defcon_p90 ?? 0;
  const xgcP90 = role?.per90.xgc_p90 ?? 1.35;

  if (player.position === "FWD") {
    const attackPts =
      (player.per90.xg_p90 * 4.0 + player.per90.xa_p90 * 3.0) * expectedMinRatio;
    const bonusPts = clamp(bpsP90 * 0.018, 0, 0.95) * expectedMinRatio;
    underlyingPts += attackPts + bonusPts;
  } else if (player.position === "MID") {
    const attackPts =
      (player.per90.xg_p90 * 5.0 + player.per90.xa_p90 * 3.0) * expectedMinRatio;
    const csPts = csP90 * 1.0 * expectedMinRatio;
    // MID DefCon (+2 at >=12): threshold-aware contribution
    const defconPts = clamp((defconP90 - 7.5) * 0.1, 0, 0.65) * expectedMinRatio;
    const bonusPts = clamp(bpsP90 * 0.016, 0, 0.85) * expectedMinRatio;
    underlyingPts += attackPts + csPts + defconPts + bonusPts;
  } else if (player.position === "DEF") {
    const csPts = csP90 * 4.0 * expectedMinRatio;
    const attackPts =
      (player.per90.xg_p90 * 5.5 + player.per90.xa_p90 * 3.0) * expectedMinRatio;
    // DEF DefCon (+2 at >=10): threshold-aware contribution
    const defconPts = clamp((defconP90 - 5.5) * 0.13, 0, 1.05) * expectedMinRatio;
    const bonusPts = clamp(bpsP90 * 0.014, 0, 0.6) * expectedMinRatio;
    // Real FPL goals-conceded penalty (-1 per 2 goals conceded) + avg yellow card drag
    const concededPenalty = xgcP90 * 0.42 * expectedMinRatio;
    underlyingPts += csPts + attackPts + defconPts + bonusPts - concededPenalty - 0.1;
  } else {
    // GK: exact FPL save weight (~1/3 pt per save) + CS + conceded penalty
    const csPts = csP90 * 4.0 * expectedMinRatio;
    const savePts = (role?.per90.saves_p90 ?? 0) * 0.3 * expectedMinRatio;
    const preventedPts =
      clamp(role?.per90.goals_prevented_p90 ?? 0, -0.4, 0.4) * 0.55;
    const bonusPts = clamp(bpsP90 * 0.014, 0, 0.55) * expectedMinRatio;
    const concededPenalty = xgcP90 * 0.42 * expectedMinRatio;
    underlyingPts += csPts + savePts + preventedPts + bonusPts - concededPenalty;
  }

  // Proven season PPG anchor (previously unused!)
  const rawPpg = fpl.points_per_game > 0 ? fpl.points_per_game : underlyingPts;
  const ppgSignal =
    player.position === "GK"
      ? Math.min(rawPpg, 4.8)
      : player.position === "DEF"
        ? Math.min(rawPpg, 5.4)
        : rawPpg;

  // Damped short-term form so 2-3 game hot streaks don't hijack the XI
  const rawForm = fpl.form > 0 ? fpl.form : ppgSignal;
  const formCap =
    player.position === "GK" ? 4.6 : player.position === "DEF" ? 5.2 : 6.2;
  const dampedForm =
    rawForm > formCap ? formCap + (rawForm - formCap) * 0.35 : rawForm;

  const rawEp = fpl.ep_next > 0 ? fpl.ep_next : ppgSignal;
  const epSignal =
    player.position === "GK"
      ? Math.min(rawEp, 4.8)
      : player.position === "DEF"
        ? Math.min(rawEp, 5.4)
        : Math.min(rawEp, 9.0);

  // Balanced blend: 45% calibrated underlying, 25% season PPG, 15% damped form, 15% official ep_next
  const rawBase =
    underlyingPts * 0.45 +
    ppgSignal * 0.25 +
    dampedForm * 0.15 +
    epSignal * 0.15;

  let setPieceBonus = 0;
  if (fpl.penalties_order === 1) setPieceBonus += 0.32;
  if (fpl.corners_order === 1 || fpl.freekicks_order === 1) setPieceBonus += 0.1;

  // Detect recent benching/rotation collapse (e.g. form drops sharply below season PPG)
  const rotationRiskFactor =
    fpl.points_per_game >= 3.2 && fpl.form < fpl.points_per_game * 0.45
      ? 0.85
      : 1.0;

  const posMax =
    player.position === "GK" ? 4.8 : player.position === "DEF" ? 5.6 : 9.5;

  const projectedPts = r1(
    clamp(
      (rawBase + setPieceBonus) *
        matchupFactor *
        teamMomentum *
        rotationRiskFactor,
      1.5,
      posMax
    )
  );

  // Concrete opponent L5 goal metric (GA for attackers, GF for defenders/GKs)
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

  if (fpl.points_per_game >= 4.5) {
    reasons.push(`${fpl.points_per_game.toFixed(1)} PPG`);
  } else if (fpl.form >= 5.5) {
    reasons.push(`Form ${fpl.form.toFixed(1)}`);
  }

  if (player.position === "MID" || player.position === "FWD") {
    reasons.push(`${player.per90.xgi_p90.toFixed(2)} xGI/90`);
  } else if (player.position === "DEF") {
    reasons.push(`${defconP90.toFixed(1)} DefCon/90`);
  } else {
    reasons.push(`${(role?.per90.saves_p90 ?? 0).toFixed(1)} Saves/90`);
  }

  if (fpl.penalties_order === 1) reasons.push("Primary PEN");
  else if (fpl.corners_order === 1) reasons.push("Corners #1");

  return {
    player,
    role,
    projectedPts,
    fdlScore: Math.round(clamp((projectedPts / 7.8) * 100, 35, 99)),
    matchupFactor: Math.round(matchupFactor * 100) / 100,
    nextFixture,
    fixtures,
    reasons,
  };
}

function isDefensivePos(pos: FplPos): boolean {
  return pos === "GK" || pos === "DEF";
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
  // Max 2 defensive players (GK+DEF) from the same club to eliminate triple-up CS wipeout risk
  const defClubCount = new Map<string, number>();

  const canAdd = (item: ScoredFplPlayer) => {
    const team = item.player.team;
    if ((clubCount.get(team) ?? 0) >= 3) return false;
    if (isDefensivePos(item.player.position) && (defClubCount.get(team) ?? 0) >= 2) {
      return false;
    }
    return true;
  };

  const order: FplPos[] = ["MID", "FWD", "DEF", "GK"];
  for (const pos of order) {
    for (const item of pools[pos]) {
      if (picked[pos].length >= targets[pos]) break;
      if (!canAdd(item)) continue;
      picked[pos].push(item);
      const team = item.player.team;
      clubCount.set(team, (clubCount.get(team) ?? 0) + 1);
      if (isDefensivePos(pos)) {
        defClubCount.set(team, (defClubCount.get(team) ?? 0) + 1);
      }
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

            const sameTeam = cand.player.team === current.player.team;
            const candClubCount =
              (clubCount.get(cand.player.team) ?? 0) - (sameTeam ? 1 : 0);
            if (candClubCount >= 3) continue;

            if (isDefensivePos(pos)) {
              const candDefCount =
                (defClubCount.get(cand.player.team) ?? 0) - (sameTeam ? 1 : 0);
              if (candDefCount >= 2) continue;
            }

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
      const oldTeam = oldItem.player.team;
      const newTeam = bestSwap.candidate.player.team;

      clubCount.set(oldTeam, (clubCount.get(oldTeam) ?? 1) - 1);
      clubCount.set(newTeam, (clubCount.get(newTeam) ?? 0) + 1);
      if (isDefensivePos(bestSwap.pos)) {
        defClubCount.set(oldTeam, (defClubCount.get(oldTeam) ?? 1) - 1);
        defClubCount.set(newTeam, (defClubCount.get(newTeam) ?? 0) + 1);
      }

      picked[bestSwap.pos][bestSwap.idx] = bestSwap.candidate;
    }
  }

  const allXI = [...picked.GK, ...picked.DEF, ...picked.MID, ...picked.FWD];
  // Prioritize attackers (MID/FWD) for Captain & Vice Captain (higher haul ceiling)
  const attackers = allXI
    .filter((x) => x.player.position === "MID" || x.player.position === "FWD")
    .sort((a, b) => b.projectedPts - a.projectedPts);
  const fallbackOutfield = allXI
    .filter((x) => x.player.position !== "GK")
    .sort((a, b) => b.projectedPts - a.projectedPts);
  const capPool = attackers.length >= 2 ? attackers : fallbackOutfield;

  const captain = capPool[0] ?? allXI[0];
  const viceCaptain = capPool[1] ?? captain;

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