import {
  getSeasonData,
  SEASONS,
  type Player,
  type RoleMetric,
  type SeasonId,
} from "@/lib/seasonData";

export type ArchetypeId =
  | "destroyer"
  | "box_to_box"
  | "playmaker"
  | "finisher"
  | "attacking_def"
  | "stopper"
  | "shot_stopper";

export interface ArchetypeDef {
  id: ArchetypeId;
  title: string;
  shortRole: string;
  positions: Array<"GK" | "DEF" | "MID" | "FWD">;
  description: string;
  formulaNote: (hasDef: boolean) => string;
}

export interface StatChip {
  label: string;
  value: string;
  highlight?: boolean;
}

export interface ArchetypeResult {
  player: Player;
  role?: RoleMetric;
  fitScore: number;
  badge: string | null;
  stats: StatChip[];
}

export interface ReplacementResult {
  player: Player;
  role?: RoleMetric;
  matchScore: number;
  ageDelta: number | null;
  highlights: string[];
  stats: StatChip[];
}

export const BIG_SIX = new Set([
  "Arsenal",
  "Chelsea",
  "Liverpool",
  "Man City",
  "Man Utd",
  "Spurs",
]);

export const ARCHETYPES: ArchetypeDef[] = [
  {
    id: "destroyer",
    title: "Ball-Winning Destroyer",
    shortRole: "CDM / MID",
    positions: ["MID"],
    description: "High-volume ball winners who break up play and shield the back line.",
    formulaNote: (hasDef) =>
      hasDef
        ? "40% DefCon/90 · 35% Tackles/90 · 25% Recoveries/90"
        : "45% Low xGC/90 · 35% BPS/90 · 20% Clean Sheets/90 (24/25 proxy)",
  },
  {
    id: "box_to_box",
    title: "Box-to-Box Engine",
    shortRole: "CM / MID",
    positions: ["MID"],
    description: "Two-way midfielders combining final-third threat with defensive work rate.",
    formulaNote: (hasDef) =>
      hasDef
        ? "40% xGI/90 · 30% Recoveries/90 · 30% DefCon/90"
        : "50% xGI/90 · 30% xA/90 · 20% BPS/90",
  },
  {
    id: "playmaker",
    title: "Playmaker / Creator",
    shortRole: "CAM / Winger",
    positions: ["MID", "FWD"],
    description: "Chance-creation hubs driving expected assists and final-third supply.",
    formulaNote: () => "50% xA/90 · 25% Assists/90 · 25% xGI/90",
  },
  {
    id: "finisher",
    title: "Clinical Finisher",
    shortRole: "ST / FWD",
    positions: ["FWD", "MID"],
    description: "High-threat scorers who convert chances at or above expected rates.",
    formulaNote: () => "45% Goals/90 · 35% xG/90 · 20% Finishing vs xG",
  },
  {
    id: "attacking_def",
    title: "Attacking Defender",
    shortRole: "FB / WB / DEF",
    positions: ["DEF"],
    description: "Progressive fullbacks and ball-playing defenders adding real attacking output.",
    formulaNote: (hasDef) =>
      hasDef
        ? "45% xGI/90 · 30% xA/90 · 25% DefCon/90"
        : "50% xGI/90 · 35% xA/90 · 15% Clean Sheets/90",
  },
  {
    id: "stopper",
    title: "Shutdown Stopper",
    shortRole: "CB / DEF",
    positions: ["DEF"],
    description: "Dominant box defenders leading in clearances, blocks, interceptions, and low xGC.",
    formulaNote: (hasDef) =>
      hasDef
        ? "35% CBI/90 · 35% DefCon/90 · 30% Low xGC/90"
        : "45% Low xGC/90 · 35% Clean Sheets/90 · 20% BPS/90",
  },
  {
    id: "shot_stopper",
    title: "Shot-Stopping Wall",
    shortRole: "GK",
    positions: ["GK"],
    description: "Goalkeepers outperforming expected goals conceded with strong save volume.",
    formulaNote: () => "45% Goals Prevented/90 · 30% Saves/90 · 25% Clean Sheets/90",
  },
];

export function getPlayerName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function pct(val: number | null | undefined): number {
  if (typeof val !== "number" || Number.isNaN(val)) return 0;
  return Math.max(0, Math.min(100, val));
}

function clampScore(v: number): number {
  return Math.max(1, Math.min(99, Math.round(v)));
}

export function runArchetypeScout(params: {
  season: SeasonId;
  archetypeId: ArchetypeId;
  maxAge: number | null;
  minMinutes: number;
  excludeBigSix: boolean;
  limit?: number;
}): ArchetypeResult[] {
  const { season, archetypeId, maxAge, minMinutes, excludeBigSix, limit = 8 } = params;
  const { players, roleMetrics } = getSeasonData(season);
  const hasDef = SEASONS[season].hasDefensiveStats;
  const def = ARCHETYPES.find((a) => a.id === archetypeId) ?? ARCHETYPES[0];

  const eligible = players.filter((p) => {
    if (!def.positions.includes(p.position)) return false;
    if (p.minutes < minMinutes) return false;
    if (maxAge !== null && (p.age === null || p.age > maxAge)) return false;
    if (excludeBigSix && BIG_SIX.has(p.team)) return false;
    return true;
  });

  const scored = eligible.map((p) => {
    const r = roleMetrics[String(p.id)];
    const pp = p.percentiles ?? {};
    const rp = r?.percentiles ?? {};

    let rawScore = 0;
    let stats: StatChip[] = [];

    switch (archetypeId) {
      case "destroyer": {
        if (hasDef && r) {
          rawScore =
            0.4 * pct(rp.defcon_p90) +
            0.35 * pct(rp.tackles_p90) +
            0.25 * pct(rp.recoveries_p90);
          stats = [
            { label: "DefCon/90", value: (r.per90.defcon_p90 ?? 0).toFixed(2), highlight: true },
            { label: "Tkl/90", value: (r.per90.tackles_p90 ?? 0).toFixed(2) },
            { label: "Rec/90", value: (r.per90.recoveries_p90 ?? 0).toFixed(2) },
            { label: "CBI/90", value: (r.per90.cbi_p90 ?? 0).toFixed(2) },
          ];
        } else {
          rawScore =
            0.45 * pct(rp.xgc_p90) +
            0.35 * pct(rp.bps_p90) +
            0.2 * pct(rp.clean_sheets_p90);
          stats = [
            { label: "xGC/90", value: (r?.per90.xgc_p90 ?? 0).toFixed(2), highlight: true },
            { label: "BPS/90", value: (r?.per90.bps_p90 ?? 0).toFixed(1) },
            { label: "CS", value: String(r?.clean_sheets ?? p.clean_sheets ?? 0) },
            { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2) },
          ];
        }
        break;
      }

      case "box_to_box": {
        if (hasDef && r) {
          rawScore =
            0.4 * pct(pp.xgi_p90) +
            0.3 * pct(rp.recoveries_p90) +
            0.3 * pct(rp.defcon_p90);
          stats = [
            { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2), highlight: true },
            { label: "DefCon/90", value: (r.per90.defcon_p90 ?? 0).toFixed(2), highlight: true },
            { label: "Rec/90", value: (r.per90.recoveries_p90 ?? 0).toFixed(2) },
            { label: "G / A", value: `${p.goals} / ${p.assists}` },
          ];
        } else {
          rawScore =
            0.5 * pct(pp.xgi_p90) +
            0.3 * pct(pp.xa_p90) +
            0.2 * pct(rp.bps_p90);
          stats = [
            { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2), highlight: true },
            { label: "xA/90", value: p.per90.xa_p90.toFixed(2) },
            { label: "BPS/90", value: (r?.per90.bps_p90 ?? 0).toFixed(1) },
            { label: "G / A", value: `${p.goals} / ${p.assists}` },
          ];
        }
        break;
      }

      case "playmaker": {
        rawScore =
          0.5 * pct(pp.xa_p90) +
          0.25 * pct(pp.assists_p90) +
          0.25 * pct(pp.xgi_p90);
        stats = [
          { label: "xA/90", value: p.per90.xa_p90.toFixed(2), highlight: true },
          { label: "A/90", value: p.per90.assists_p90.toFixed(2) },
          { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2) },
          { label: "Assists", value: String(p.assists) },
        ];
        break;
      }

      case "finisher": {
        const diff = p.goals - p.xg;
        const finishingPct = Math.max(0, Math.min(100, 50 + diff * 10));
        rawScore =
          0.45 * pct(pp.goals_p90) +
          0.35 * pct(pp.xg_p90) +
          0.2 * finishingPct;
        stats = [
          { label: "G/90", value: p.per90.goals_p90.toFixed(2), highlight: true },
          { label: "xG/90", value: p.per90.xg_p90.toFixed(2) },
          {
            label: "G - xG",
            value: `${diff >= 0 ? "+" : ""}${diff.toFixed(1)}`,
          },
          { label: "Goals", value: String(p.goals) },
        ];
        break;
      }

      case "attacking_def": {
        if (hasDef && r) {
          rawScore =
            0.45 * pct(pp.xgi_p90) +
            0.3 * pct(pp.xa_p90) +
            0.25 * pct(rp.defcon_p90);
          stats = [
            { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2), highlight: true },
            { label: "xA/90", value: p.per90.xa_p90.toFixed(2) },
            { label: "DefCon/90", value: (r.per90.defcon_p90 ?? 0).toFixed(2) },
            { label: "G / A", value: `${p.goals} / ${p.assists}` },
          ];
        } else {
          rawScore =
            0.5 * pct(pp.xgi_p90) +
            0.35 * pct(pp.xa_p90) +
            0.15 * pct(rp.clean_sheets_p90);
          stats = [
            { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2), highlight: true },
            { label: "xA/90", value: p.per90.xa_p90.toFixed(2) },
            { label: "CS", value: String(r?.clean_sheets ?? p.clean_sheets ?? 0) },
            { label: "G / A", value: `${p.goals} / ${p.assists}` },
          ];
        }
        break;
      }

      case "stopper": {
        if (hasDef && r) {
          rawScore =
            0.35 * pct(rp.cbi_p90) +
            0.35 * pct(rp.defcon_p90) +
            0.3 * pct(rp.xgc_p90);
          stats = [
            { label: "CBI/90", value: (r.per90.cbi_p90 ?? 0).toFixed(2), highlight: true },
            { label: "DefCon/90", value: (r.per90.defcon_p90 ?? 0).toFixed(2), highlight: true },
            { label: "xGC/90", value: r.per90.xgc_p90.toFixed(2) },
            { label: "Tkl/90", value: (r.per90.tackles_p90 ?? 0).toFixed(2) },
          ];
        } else {
          rawScore =
            0.45 * pct(rp.xgc_p90) +
            0.35 * pct(rp.clean_sheets_p90) +
            0.2 * pct(rp.bps_p90);
          stats = [
            { label: "xGC/90", value: (r?.per90.xgc_p90 ?? 0).toFixed(2), highlight: true },
            { label: "CS", value: String(r?.clean_sheets ?? p.clean_sheets ?? 0) },
            { label: "BPS/90", value: (r?.per90.bps_p90 ?? 0).toFixed(1) },
            { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2) },
          ];
        }
        break;
      }

      case "shot_stopper": {
        rawScore =
          0.45 * pct(rp.goals_prevented_p90) +
          0.3 * pct(rp.saves_p90) +
          0.25 * pct(rp.clean_sheets_p90);
        const gp = r?.goals_prevented ?? 0;
        stats = [
          {
            label: "Prevented",
            value: `${gp >= 0 ? "+" : ""}${gp.toFixed(1)}`,
            highlight: true,
          },
          { label: "Saves/90", value: (r?.per90.saves_p90 ?? 0).toFixed(2) },
          { label: "CS", value: String(r?.clean_sheets ?? p.clean_sheets ?? 0) },
          { label: "xGC/90", value: (r?.per90.xgc_p90 ?? 0).toFixed(2) },
        ];
        break;
      }
    }

    const fitScore = clampScore(rawScore);
    let badge: string | null = null;
    if (!BIG_SIX.has(p.team) && fitScore >= 75 && p.age !== null && p.age <= 24) {
      badge = "Hidden Gem";
    } else if (fitScore >= 85) {
      badge = "Elite Fit";
    } else if (fitScore >= 72) {
      badge = "Strong Fit";
    }

    return { player: p, role: r, fitScore, badge, stats };
  });

  return scored
    .sort((a, b) => b.fitScore - a.fitScore || b.player.minutes - a.player.minutes)
    .slice(0, limit);
}

function getFeatureVector(
  p: Player,
  r: RoleMetric | undefined,
  hasDef: boolean
): number[] {
  const pp = p.percentiles ?? {};
  const rp = r?.percentiles ?? {};

  if (p.position === "GK") {
    return [
      pct(rp.goals_prevented_p90),
      pct(rp.saves_p90),
      pct(rp.clean_sheets_p90),
      pct(rp.xgc_p90),
      pct(rp.bps_p90),
    ];
  }

  if (p.position === "DEF") {
    if (hasDef && r) {
      return [
        pct(rp.defcon_p90),
        pct(rp.tackles_p90),
        pct(rp.recoveries_p90),
        pct(rp.cbi_p90),
        pct(rp.xgc_p90),
        pct(pp.xgi_p90),
        pct(pp.xa_p90),
      ];
    }
    return [
      pct(rp.clean_sheets_p90),
      pct(rp.xgc_p90),
      pct(rp.bps_p90),
      pct(pp.xgi_p90),
      pct(pp.xa_p90),
    ];
  }

  if (p.position === "MID" && hasDef && r) {
    return [
      pct(pp.xg_p90),
      pct(pp.xa_p90),
      pct(pp.xgi_p90),
      pct(rp.tackles_p90),
      pct(rp.recoveries_p90),
      pct(rp.defcon_p90),
    ];
  }

  return [
    pct(pp.goals_p90),
    pct(pp.assists_p90),
    pct(pp.xg_p90),
    pct(pp.xa_p90),
    pct(pp.xgi_p90),
  ];
}

function vectorSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let sumSq = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sumSq += diff * diff;
  }
  const rmsDist = Math.sqrt(sumSq / a.length); // 0..100
  return clampScore(100 - rmsDist * 1.15);
}

export function findReplacements(params: {
  season: SeasonId;
  target: Player;
  youngerOnly: boolean;
  excludeSameClub: boolean;
  excludeBigSix: boolean;
  minMinutes: number;
  limit?: number;
}): ReplacementResult[] {
  const {
    season,
    target,
    youngerOnly,
    excludeSameClub,
    excludeBigSix,
    minMinutes,
    limit = 6,
  } = params;

  const { players, roleMetrics } = getSeasonData(season);
  const hasDef = SEASONS[season].hasDefensiveStats;
  const targetRole = roleMetrics[String(target.id)];
  const targetVec = getFeatureVector(target, targetRole, hasDef);

  const candidates = players.filter((p) => {
    if (p.id === target.id) return false;
    if (p.position !== target.position) return false;
    if (p.minutes < minMinutes) return false;
    if (excludeSameClub && p.team === target.team) return false;
    if (excludeBigSix && BIG_SIX.has(p.team)) return false;
    if (youngerOnly) {
      if (target.age === null || p.age === null || p.age >= target.age) {
        return false;
      }
    }
    return true;
  });

  return candidates
    .map((p) => {
      const r = roleMetrics[String(p.id)];
      const vec = getFeatureVector(p, r, hasDef);
      const matchScore = vectorSimilarity(targetVec, vec);
      const ageDelta =
        target.age !== null && p.age !== null ? p.age - target.age : null;

      const highlights: string[] = [];
      if (ageDelta !== null && ageDelta < 0) {
        highlights.push(`${Math.abs(ageDelta)} yrs younger`);
      }

      if (p.position === "GK" && r && targetRole) {
        const gpDiff = r.goals_prevented - targetRole.goals_prevented;
        if (gpDiff >= 0.5) {
          highlights.push(`+${gpDiff.toFixed(1)} Goals Prevented`);
        }
      } else if (hasDef && r && targetRole && (p.position === "DEF" || p.position === "MID")) {
        const defDiff = (r.per90.defcon_p90 ?? 0) - (targetRole.per90.defcon_p90 ?? 0);
        if (defDiff >= 0.6) {
          highlights.push(`+${defDiff.toFixed(1)} DefCon/90`);
        }
      }

      const xgiDiff = p.per90.xgi_p90 - target.per90.xgi_p90;
      if (p.position !== "GK" && xgiDiff >= 0.05) {
        highlights.push(`+${xgiDiff.toFixed(2)} xGI/90`);
      }

      if (!BIG_SIX.has(p.team)) {
        highlights.push("Non-Big 6");
      }

      let stats: StatChip[];
      if (p.position === "GK" && r) {
        stats = [
          {
            label: "Prevented",
            value: `${r.goals_prevented >= 0 ? "+" : ""}${r.goals_prevented.toFixed(1)}`,
            highlight: true,
          },
          { label: "Saves/90", value: r.per90.saves_p90.toFixed(2) },
          { label: "CS", value: String(r.clean_sheets) },
          { label: "xGC/90", value: r.per90.xgc_p90.toFixed(2) },
        ];
      } else if (p.position === "DEF" && hasDef && r) {
        stats = [
          { label: "DefCon/90", value: (r.per90.defcon_p90 ?? 0).toFixed(2), highlight: true },
          { label: "Tkl/90", value: (r.per90.tackles_p90 ?? 0).toFixed(2) },
          { label: "CBI/90", value: (r.per90.cbi_p90 ?? 0).toFixed(2) },
          { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2) },
        ];
      } else {
        stats = [
          { label: "xGI/90", value: p.per90.xgi_p90.toFixed(2), highlight: true },
          { label: "xG/90", value: p.per90.xg_p90.toFixed(2) },
          { label: "xA/90", value: p.per90.xa_p90.toFixed(2) },
          hasDef && p.position === "MID" && r
            ? { label: "DefCon/90", value: (r.per90.defcon_p90 ?? 0).toFixed(2) }
            : { label: "G / A", value: `${p.goals} / ${p.assists}` },
        ];
      }

      return {
        player: p,
        role: r,
        matchScore,
        ageDelta,
        highlights: highlights.slice(0, 3),
        stats,
      };
    })
    .sort((a, b) => b.matchScore - a.matchScore || b.player.minutes - a.player.minutes)
    .slice(0, limit);
}