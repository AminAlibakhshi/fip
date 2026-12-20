import players2425 from "@/data/players_pl_2425.json";
import similar2425 from "@/data/similar_players_pl_2425.json";
import photos2425 from "@/data/player_photos_pl_2425.json";
import roleMetrics2425 from "@/data/role_metrics_pl_2425.json";

import players2526 from "@/data/players_pl_2526.json";
import similar2526 from "@/data/similar_players_pl_2526.json";
import photos2526 from "@/data/player_photos_pl_2526.json";
import roleMetrics2526 from "@/data/role_metrics_pl_2526.json";

export type SeasonId = "2223" | "2324" | "2425" | "2526" | "2627";

export const DEFAULT_SEASON: SeasonId = "2627";

export const ALL_SEASONS: SeasonId[] = ["2627", "2526", "2425", "2324", "2223"];

export const NEON_SEASONS: ReadonlySet<SeasonId> = new Set([
  "2223",
  "2324",
  "2627",
]);

export function isValidSeasonId(value: string | null | undefined): value is SeasonId {
  return (
    value === "2223" ||
    value === "2324" ||
    value === "2425" ||
    value === "2526" ||
    value === "2627"
  );
}

export interface SeasonMeta {
  id: SeasonId;
  label: string;
  shortLabel: string;
  hasDefensiveStats: boolean;
  isLive?: boolean;
}

export const SEASONS: Record<SeasonId, SeasonMeta> = {
  "2223": {
    id: "2223",
    label: "2022/23",
    shortLabel: "22/23",
    hasDefensiveStats: false,
  },
  "2324": {
    id: "2324",
    label: "2023/24",
    shortLabel: "23/24",
    hasDefensiveStats: false,
  },
  "2425": {
    id: "2425",
    label: "2024/25",
    shortLabel: "24/25",
    hasDefensiveStats: true,
  },
  "2526": {
    id: "2526",
    label: "2025/26",
    shortLabel: "25/26",
    hasDefensiveStats: true,
  },
  "2627": {
    id: "2627",
    label: "2026/27",
    shortLabel: "26/27",
    hasDefensiveStats: true,
    isLive: true,
  },
};

export interface NextFixture {
  gw: number;
  opp: string;
  is_home: boolean;
  fdr: number;
  opp_last5?: string;
  opp_pts5?: number;
  opp_gf5?: number;
  opp_ga5?: number;
}

export interface FplMetrics {
  price: number;
  ownership: number;
  form: number;
  total_points: number;
  event_points: number;
  points_per_game: number;
  ep_next: number;
  value_season: number;
  xgi_per_m: number;
  xgi_p90_per_m: number;
  status: string;
  chance_of_playing: number;
  news: string;
  transfers_in_event: number;
  transfers_out_event: number;
  net_transfers_event: number;
  cost_change_event: number;
  cost_change_start: number;
  penalties_order: number | null;
  corners_order: number | null;
  freekicks_order: number | null;
  ict_index: number;
  bonus: number;
  team_last5?: string;
  team_pts5?: number;
  team_gf5?: number;
  team_ga5?: number;
  next_gw?: number;
  next_fixtures?: NextFixture[];
}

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
  fpl?: FplMetrics;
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

const EMPTY_DATASET: SeasonDataset = {
  players: [],
  similar: {},
  photos: {},
  roleMetrics: {},
};

const DATASETS: Record<SeasonId, SeasonDataset> = {
  "2223": EMPTY_DATASET,
  "2324": EMPTY_DATASET,
  "2425": {
    players: players2425 as unknown as Player[],
    similar: similar2425 as unknown as Record<string, SimilarEntry[]>,
    photos: photos2425 as unknown as Record<
      string,
      string | number | { code?: string | number }
    >,
    roleMetrics: roleMetrics2425 as unknown as Record<string, RoleMetric>,
  },
  "2526": {
    players: players2526 as unknown as Player[],
    similar: similar2526 as unknown as Record<string, SimilarEntry[]>,
    photos: photos2526 as unknown as Record<
      string,
      string | number | { code?: string | number }
    >,
    roleMetrics: roleMetrics2526 as unknown as Record<string, RoleMetric>,
  },
  "2627": EMPTY_DATASET,
};

export function registerSeasonData(
  season: SeasonId,
  dataset: SeasonDataset
): void {
  DATASETS[season] = dataset;
}

export function hasLoadedSeasonData(season: SeasonId): boolean {
  return (DATASETS[season]?.players.length ?? 0) > 0;
}

export function getSeasonData(season: SeasonId): SeasonDataset {
  return DATASETS[season] ?? DATASETS["2526"];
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