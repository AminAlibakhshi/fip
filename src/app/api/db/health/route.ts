import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export async function GET() {
  const startedAt = Date.now();
  try {
    const sql = getDb();
    const rows = await sql`
      SELECT
        (SELECT COUNT(*)::int FROM seasons) AS seasons,
        (SELECT COUNT(*)::int FROM players) AS players,
        (SELECT COUNT(*)::int FROM player_season_stats) AS stats,
        (SELECT COUNT(*)::int FROM player_similarities) AS similarities
    `;
    const bySeason = await sql`
      SELECT season_id, COUNT(*)::int AS players
      FROM players
      GROUP BY season_id
      ORDER BY season_id
    `;

    return NextResponse.json({
      ok: true,
      source: "neon",
      latencyMs: Date.now() - startedAt,
      totals: rows[0],
      bySeason,
    });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        source: "neon",
        latencyMs: Date.now() - startedAt,
        error: err instanceof Error ? err.message : "Database check failed",
      },
      { status: 500 }
    );
  }
}