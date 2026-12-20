import { NextRequest, NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import type {
  FplMetrics,
  Player,
  RoleMetric,
  SimilarEntry,
} from "@/lib/seasonData";

const ALLOWED_SEASONS = new Set(["2223", "2324", "2425", "2526", "2627"]);

type RawRoleMetrics = {
  saves?: number;
  goals_conceded?: number;
  xgc?: number;
  goals_prevented?: number;
  penalties_saved?: number;
  clean_sheets?: number;
  bps?: number;
  yellow_cards?: number;
  red_cards?: number;
  tackles?: number;
  recoveries?: number;
  cbi?: number;
  defensive_contribution?: number;
  per90?: Record<string, number>;
  percentiles?: Record<string, number> | null;
};

function normalizeRoleMetric(
  raw: RawRoleMetrics | null | undefined
): RoleMetric | null {
  if (!raw || typeof raw !== "object") return null;
  const p90 = raw.per90 ?? {};
  const pct = raw.percentiles ?? null;

  return {
    saves: Number(raw.saves ?? 0),
    goals_conceded: Number(raw.goals_conceded ?? 0),
    xgc: Number(raw.xgc ?? 0),
    goals_prevented: Number(raw.goals_prevented ?? 0),
    penalties_saved: Number(raw.penalties_saved ?? 0),
    clean_sheets: Number(raw.clean_sheets ?? 0),
    bps: Number(raw.bps ?? 0),
    yellow_cards:
      raw.yellow_cards != null ? Number(raw.yellow_cards) : undefined,
    red_cards: raw.red_cards != null ? Number(raw.red_cards) : undefined,
    tackles: raw.tackles != null ? Number(raw.tackles) : undefined,
    recoveries: raw.recoveries != null ? Number(raw.recoveries) : undefined,
    cbi: raw.cbi != null ? Number(raw.cbi) : undefined,
    defensive_contribution:
      raw.defensive_contribution != null
        ? Number(raw.defensive_contribution)
        : undefined,
    per90: {
      saves_p90: Number(p90.saves_p90 ?? 0),
      goals_conceded_p90: Number(p90.goals_conceded_p90 ?? 0),
      xgc_p90: Number(p90.xgc_p90 ?? 0),
      goals_prevented_p90: Number(p90.goals_prevented_p90 ?? 0),
      clean_sheets_p90: Number(p90.clean_sheets_p90 ?? 0),
      bps_p90: Number(p90.bps_p90 ?? 0),
      tackles_p90:
        p90.tackles_p90 != null ? Number(p90.tackles_p90) : undefined,
      recoveries_p90:
        p90.recoveries_p90 != null ? Number(p90.recoveries_p90) : undefined,
      cbi_p90: p90.cbi_p90 != null ? Number(p90.cbi_p90) : undefined,
      defcon_p90:
        p90.defcon_p90 != null
          ? Number(p90.defcon_p90)
          : p90.defensive_contribution_p90 != null
            ? Number(p90.defensive_contribution_p90)
            : undefined,
    },
    percentiles: pct
      ? {
          saves_p90: pct.saves_p90 != null ? Number(pct.saves_p90) : undefined,
          goals_conceded_p90:
            pct.goals_conceded_p90 != null
              ? Number(pct.goals_conceded_p90)
              : undefined,
          xgc_p90: pct.xgc_p90 != null ? Number(pct.xgc_p90) : undefined,
          goals_prevented_p90:
            pct.goals_prevented_p90 != null
              ? Number(pct.goals_prevented_p90)
              : undefined,
          clean_sheets_p90:
            pct.clean_sheets_p90 != null
              ? Number(pct.clean_sheets_p90)
              : undefined,
          bps_p90: pct.bps_p90 != null ? Number(pct.bps_p90) : undefined,
          tackles_p90:
            pct.tackles_p90 != null ? Number(pct.tackles_p90) : undefined,
          recoveries_p90:
            pct.recoveries_p90 != null ? Number(pct.recoveries_p90) : undefined,
          cbi_p90: pct.cbi_p90 != null ? Number(pct.cbi_p90) : undefined,
          defcon_p90:
            pct.defcon_p90 != null
              ? Number(pct.defcon_p90)
              : pct.defensive_contribution_p90 != null
                ? Number(pct.defensive_contribution_p90)
                : undefined,
        }
      : null,
  };
}

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ seasonId: string }> }
) {
  const { seasonId } = await context.params;
  if (!ALLOWED_SEASONS.has(seasonId)) {
    return NextResponse.json({ error: "Invalid seasonId" }, { status: 400 });
  }

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return NextResponse.json(
      { error: "DATABASE_URL not configured" },
      { status: 500 }
    );
  }

  try {
    const start = Date.now();
    const sql = neon(databaseUrl);

    const [seasonRows, playerRows, simRows] = await Promise.all([
      sql`
        SELECT id, league, label, short_label, has_defensive_stats, current_gw, updated_at
        FROM seasons
        WHERE id = ${seasonId}
        LIMIT 1
      `,
      sql`
        SELECT
          p.player_id,
          p.name,
          p.web_name,
          p.team,
          p.position,
          p.age,
          p.photo_url,
          p.source,
          s.minutes,
          s.starts,
          s.goals,
          s.assists,
          s.xg,
          s.xa,
          s.xgi,
          s.clean_sheets,
          s.per90,
          s.percentiles,
          s.role_metrics,
          s.fpl_metrics
        FROM players p
        JOIN player_season_stats s
          ON p.season_id = s.season_id AND p.player_id = s.player_id
        WHERE p.season_id = ${seasonId}
        ORDER BY s.minutes DESC, p.player_id ASC
      `,
      sql`
        SELECT player_id, similar_player_id, similarity, rank
        FROM player_similarities
        WHERE season_id = ${seasonId}
        ORDER BY player_id ASC, rank ASC
      `,
    ]);

    const players: Player[] = [];
    const photos: Record<string, string> = {};
    const roleMetrics: Record<string, RoleMetric> = {};

    for (const row of playerRows) {
      const id = Number(row.player_id);
      const idKey = String(id);
      const fplRaw = row.fpl_metrics as FplMetrics | null;
      const hasFpl =
        fplRaw && typeof fplRaw === "object" && Object.keys(fplRaw).length > 0;

      players.push({
        id,
        name: String(row.name),
        web_name: row.web_name ? String(row.web_name) : undefined,
        team: String(row.team),
        position: row.position as Player["position"],
        age: row.age != null ? Number(row.age) : null,
        minutes: Number(row.minutes ?? 0),
        starts: row.starts != null ? Number(row.starts) : undefined,
        goals: Number(row.goals ?? 0),
        assists: Number(row.assists ?? 0),
        xg: Number(row.xg ?? 0),
        xa: Number(row.xa ?? 0),
        xgi: Number(row.xgi ?? 0),
        clean_sheets:
          row.clean_sheets != null ? Number(row.clean_sheets) : undefined,
        per90: (row.per90 as Player["per90"]) ?? {
          goals_p90: 0,
          assists_p90: 0,
          xg_p90: 0,
          xa_p90: 0,
          xgi_p90: 0,
        },
        percentiles: (row.percentiles as Player["percentiles"]) ?? null,
        source: row.source ? String(row.source) : undefined,
        fpl: hasFpl ? fplRaw : undefined,
      });

      if (row.photo_url) {
        photos[idKey] = String(row.photo_url);
      }

      const rm = normalizeRoleMetric(row.role_metrics as RawRoleMetrics | null);
      if (rm) {
        roleMetrics[idKey] = rm;
      }
    }

    const similar: Record<string, SimilarEntry[]> = {};
    for (const row of simRows) {
      const key = String(row.player_id);
      if (!similar[key]) similar[key] = [];
      similar[key].push({
        id: Number(row.similar_player_id),
        similarity: Number(row.similarity),
      });
    }

    const sMeta = seasonRows[0] ?? null;
    const isLive = seasonId === "2627";

    return NextResponse.json(
      {
        source: "neon",
        latencyMs: Date.now() - start,
        meta: {
          id: seasonId,
          currentGw:
            sMeta?.current_gw != null ? Number(sMeta.current_gw) : null,
          updatedAt: sMeta?.updated_at ?? null,
        },
        players,
        similar,
        photos,
        roleMetrics,
      },
      {
        headers: {
          "Cache-Control": isLive
            ? "public, s-maxage=300, stale-while-revalidate=3600"
            : "public, s-maxage=86400, stale-while-revalidate=604800",
        },
      }
    );
  } catch (err) {
    console.error("Failed to fetch season from Neon:", err);
    return NextResponse.json(
      { error: "Failed to load season dataset" },
      { status: 500 }
    );
  }
}