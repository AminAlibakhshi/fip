import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSeasonData, type SeasonId } from "@/lib/seasonData";

const VALID_POSITIONS = new Set(["GK", "DEF", "MID", "FWD"]);

function parseSeason(raw: string | null): SeasonId {
  return raw === "2425" || raw === "2526" ? raw : "2526";
}

function clampInt(raw: string | null, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export async function GET(req: Request) {
  const startedAt = Date.now();
  const { searchParams } = new URL(req.url);

  const season = parseSeason(searchParams.get("season"));
  const posParam = searchParams.get("position")?.toUpperCase() ?? null;
  const position = posParam && VALID_POSITIONS.has(posParam) ? posParam : null;
  const team = searchParams.get("team")?.trim() || null;
  const q = searchParams.get("q")?.trim() || null;
  const minMinutes = clampInt(searchParams.get("minMinutes"), 0, 0, 4000);
  const limit = clampInt(searchParams.get("limit"), 50, 1, 600);
  const offset = clampInt(searchParams.get("offset"), 0, 0, 2000);

  try {
    const sql = getDb();
    const pattern = q ? `%${q}%` : null;

    const rows = await sql`
      SELECT
        p.player_id AS id,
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
        s.role_metrics
      FROM players p
      JOIN player_season_stats s
        ON s.season_id = p.season_id AND s.player_id = p.player_id
      WHERE p.season_id = ${season}
        AND s.minutes >= ${minMinutes}
        AND (${position}::text IS NULL OR p.position = ${position})
        AND (${team}::text IS NULL OR p.team = ${team})
        AND (
          ${pattern}::text IS NULL
          OR p.name ILIKE ${pattern}
          OR COALESCE(p.web_name, '') ILIKE ${pattern}
          OR p.team ILIKE ${pattern}
        )
      ORDER BY s.minutes DESC, p.player_id ASC
      LIMIT ${limit}
      OFFSET ${offset}
    `;

    const totalRows = await sql`
      SELECT COUNT(*)::int AS total
      FROM players p
      JOIN player_season_stats s
        ON s.season_id = p.season_id AND s.player_id = p.player_id
      WHERE p.season_id = ${season}
        AND s.minutes >= ${minMinutes}
        AND (${position}::text IS NULL OR p.position = ${position})
        AND (${team}::text IS NULL OR p.team = ${team})
        AND (
          ${pattern}::text IS NULL
          OR p.name ILIKE ${pattern}
          OR COALESCE(p.web_name, '') ILIKE ${pattern}
          OR p.team ILIKE ${pattern}
        )
    `;

    return NextResponse.json({
      source: "neon",
      season,
      latencyMs: Date.now() - startedAt,
      total: totalRows[0]?.total ?? rows.length,
      count: rows.length,
      limit,
      offset,
      players: rows,
    });
  } catch (err) {
    // Safe fallback to local JSON so callers never fail
    const ds = getSeasonData(season);
    const qLower = q?.toLowerCase() ?? "";
    const filtered = ds.players
      .filter((p) => {
        if (p.minutes < minMinutes) return false;
        if (position && p.position !== position) return false;
        if (team && p.team !== team) return false;
        if (
          qLower &&
          !(p.name ?? "").toLowerCase().includes(qLower) &&
          !(p.web_name ?? "").toLowerCase().includes(qLower) &&
          !p.team.toLowerCase().includes(qLower)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => b.minutes - a.minutes || a.id - b.id);

    const sliced = filtered.slice(offset, offset + limit).map((p) => ({
      ...p,
      role_metrics: ds.roleMetrics[String(p.id)] ?? null,
    }));

    return NextResponse.json({
      source: "json-fallback",
      warning: err instanceof Error ? err.message : "Neon unavailable",
      season,
      latencyMs: Date.now() - startedAt,
      total: filtered.length,
      count: sliced.length,
      limit,
      offset,
      players: sliced,
    });
  }
}