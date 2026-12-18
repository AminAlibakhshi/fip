import players2425 from "@/data/players_pl_2425.json";
import similar2425 from "@/data/similar_players_pl_2425.json";
import photos2425 from "@/data/player_photos_pl_2425.json";
import roleMetrics2425 from "@/data/role_metrics_pl_2425.json";

import players2526 from "@/data/players_pl_2526.json";
import similar2526 from "@/data/similar_players_pl_2526.json";
import photos2526 from "@/data/player_photos_pl_2526.json";
import roleMetrics2526 from "@/data/role_metrics_pl_2526.json";

export type SeasonId = "2425" | "2526";

export const DEFAULT_SEASON: SeasonId = "2526";

export interface SeasonMeta {
  id: SeasonId;
  label: string;
  shortLabel: string;
  hasDefensiveStats: boolean;
}

export const SEASONS: Record<SeasonId, SeasonMeta> = {
  "2425": {
    id: "2425",
    label: "2024/25",
    shortLabel: "24/25",
    hasDefensiveStats: false,
  },
  "2526": {
    id: "2526",
    label: "2025/26",
    shortLabel: "25/26",
    hasDefensiveStats: true,
  },
};

export interface Player {
  id: number;
  name: string;
  web_name?: string;
  team: string;
  position: "GK" | "DEF" | "MID" | "FWD";
  age: number | null;
  minutes: number;
  starts?: number;
  goals: number;
  assists: number;
  xg: number;
  xa: number;
  xgi: number;
  clean_sheets?: number;
  per90: {
    goals_p90: number;
    assists_p90: number;
    xg_p90: number;
    xa_p90: number;
    xgi_p90: number;
  };
  percentiles?: {
    goals_p90?: number;
    assists_p90?: number;
    xg_p90?: number;
    xa_p90?: number;
    xgi_p90?: number;
  } | null;
  source?: string;
}

export interface RoleMetric {
  saves: number;
  goals_conceded: number;
  xgc: number;
  goals_prevented: number;
  penalties_saved: number;
  clean_sheets: number;
  bps: number;
  yellow_cards?: number;
  red_cards?: number;
  tackles?: number;
  recoveries?: number;
  cbi?: number;
  defensive_contribution?: number;
  per90: {
    saves_p90: number;
    goals_conceded_p90: number;
    xgc_p90: number;
    goals_prevented_p90: number;
    clean_sheets_p90: number;
    bps_p90: number;
    tackles_p90?: number;
    recoveries_p90?: number;
    cbi_p90?: number;
    defcon_p90?: number;
  };
  percentiles?: {
    saves_p90?: number;
    goals_conceded_p90?: number;
    xgc_p90?: number;
    goals_prevented_p90?: number;
    clean_sheets_p90?: number;
    bps_p90?: number;
    tackles_p90?: number;
    recoveries_p90?: number;
    cbi_p90?: number;
    defcon_p90?: number;
  } | null;
}

export interface SimilarEntry {
  id: number;
  similarity: number;
}

export interface SeasonDataset {
  players: Player[];
  similar: Record<string, SimilarEntry[]>;
  photos: Record<string, string | number | { code?: string | number }>;
  roleMetrics: Record<string, RoleMetric>;
}

const DATASETS: Record<SeasonId, SeasonDataset> = {
  "2425": {
    players: players2425 as unknown as Player[],
    similar: similar2425 as unknown as Record<string, SimilarEntry[]>,
    photos: photos2425 as unknown as Record<string, string | number | { code?: string | number }>,
    roleMetrics: roleMetrics2425 as unknown as Record<string, RoleMetric>,
  },
  "2526": {
    players: players2526 as unknown as Player[],
    similar: similar2526 as unknown as Record<string, SimilarEntry[]>,
    photos: photos2526 as unknown as Record<string, string | number | { code?: string | number }>,
    roleMetrics: roleMetrics2526 as unknown as Record<string, RoleMetric>,
  },
};

export function getSeasonData(season: SeasonId): SeasonDataset {
  return DATASETS[season] ?? DATASETS[DEFAULT_SEASON];
}

export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function clubSlug(team: string): string {
  return team
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export function findMatchingPlayer(
  targetSeason: SeasonId,
  sourcePlayer: Player
): Player | undefined {
  const targetPlayers = getSeasonData(targetSeason).players;
  const targetNorm = normalizeName(sourcePlayer.name);

  const exact = targetPlayers.find((p) => normalizeName(p.name) === targetNorm);
  if (exact) return exact;

  if (sourcePlayer.web_name) {
    const webNorm = normalizeName(sourcePlayer.web_name);
    const byWebAndTeam = targetPlayers.find(
      (p) =>
        p.web_name &&
        normalizeName(p.web_name) === webNorm &&
        p.team === sourcePlayer.team
    );
    if (byWebAndTeam) return byWebAndTeam;

    const byWebUnique = targetPlayers.filter(
      (p) => p.web_name && normalizeName(p.web_name) === webNorm
    );
    if (byWebUnique.length === 1) return byWebUnique[0];
  }

  return undefined;
}