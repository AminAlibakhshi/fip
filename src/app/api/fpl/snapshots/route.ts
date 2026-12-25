import { NextResponse } from "next/server";
import { neon } from "@neondatabase/serverless";
import { buildFplPlanner } from "@/lib/fplEngine";
import type { FplMetrics, Player, RoleMetric } from "@/lib/seasonData";

const SEASON_ID = "2627";

interface FplBootstrapEvent {
  id: number;
  deadline_time: string;
  finished: boolean;
  is_current: boolean;
  is_next: boolean;
  average_entry_score: number;
}

interface FplLiveElement {
  id: number;
  stats?: {
    minutes?: number;
    total_points?: number;
    goals_scored?: number;
    assists?: number;
    clean_sheets?: number;
    bonus?: number;
  };
}

interface SnapshotPlayerItem {
  id: number;
  name: string;
  web_name: string;
  team: string;
  position: Player["position"];
  price: number;
  projectedPts: number;
  isCaptain: boolean;
  isVice: boolean;
  opp: string | null;
  isHome: boolean | null;
}

interface SnapshotActualItem {
  id: number;
  web_name: string;
  position: Player["position"];
  minutes: number;
  rawPts: number;
  multiplier: number;
  finalPts: number;
  goals: number;
  assists: number;
  cleanSheet: number;
  bonus: number;
}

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

async function fetchBootstrapEvents(): Promise<FplBootstrapEvent[]> {
  try {
    const res = await fetch(
      "https://fantasy.premierleague.com/api/bootstrap-static/",
      {
        cache: "no-store",
        headers: { "User-Agent": "FIP-Football-Intelligence/1.0" },
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as { events?: FplBootstrapEvent[] };
    return Array.isArray(data.events) ? data.events : [];
  } catch {
    return [];
  }
}

async function fetchLiveEventElements(gw: number) {
  const map = new Map<number, FplLiveElement>();
  try {
    const res = await fetch(
      `https://fantasy.premierleague.com/api/event/${gw}/live/`,
      {
        cache: "no-store",
        headers: { "User-Agent": "FIP-Football-Intelligence/1.0" },
      }
    );
    if (!res.ok) return map;
    const data = (await res.json()) as { elements?: FplLiveElement[] };
    for (const el of data.elements ?? []) {
      map.set(Number(el.id), el);
    }
  } catch {
    // Ignore transient network errors
  }
  return map;
}

export async function GET() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return NextResponse.json(
      { error: "DATABASE_URL not configured" },
      { status: 500 }
    );
  }

  try {
    const sql = neon(databaseUrl);

    // 1. Ensure snapshot table exists
    await sql`
      CREATE TABLE IF NOT EXISTS fpl_gw_snapshots (
        season_id TEXT NOT NULL,
        gw INTEGER NOT NULL,
        deadline_time TIMESTAMPTZ,
        locked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
        formation TEXT NOT NULL,
        total_cost DOUBLE PRECISION NOT NULL,
        projected_pts DOUBLE PRECISION NOT NULL,
        captain_id INTEGER NOT NULL,
        vice_id INTEGER NOT NULL,
        xi_json JSONB NOT NULL,
        captains_json JSONB,
        differentials_json JSONB,
        actual_pts INTEGER,
        gw_average_pts INTEGER,
        actual_breakdown_json JSONB,
        graded_at TIMESTAMPTZ,
        PRIMARY KEY (season_id, gw)
      )
    `;

    // 2. Load live 26/27 players from Neon + FPL bootstrap events in parallel
    const [playerRows, events] = await Promise.all([
      sql`
        SELECT
          p.player_id,
          p.name,
          p.web_name,
          p.team,
          p.position,
          p.age,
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
        WHERE p.season_id = ${SEASON_ID}
      `,
      fetchBootstrapEvents(),
    ]);

    const eventByGw = new Map<number, FplBootstrapEvent>();
    for (const ev of events) {
      eventByGw.set(ev.id, ev);
    }

    const players: Player[] = [];
    const roleMetrics: Record<string, RoleMetric> = {};

    for (const row of playerRows) {
      const id = Number(row.player_id);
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

      const rm = normalizeRoleMetric(row.role_metrics as RawRoleMetrics | null);
      if (rm) {
        roleMetrics[String(id)] = rm;
      }
    }

    // 3. Upsert upcoming GW Optimal XI while before deadline (freeze forever once deadline passes)
    const planner = buildFplPlanner(players, roleMetrics, "budget", "next1");
    let syncedGw: number | null = null;

    if (planner) {
      const gw = planner.nextGw;
      const ev = eventByGw.get(gw);
      const deadlineIso = ev?.deadline_time ?? null;
      const beforeDeadline = deadlineIso
        ? Date.now() < new Date(deadlineIso).getTime()
        : true;

      const allXI = [
        ...planner.bestXI.gk,
        ...planner.bestXI.def,
        ...planner.bestXI.mid,
        ...planner.bestXI.fwd,
      ];

      const xiItems: SnapshotPlayerItem[] = allXI.map((item) => ({
        id: item.player.id,
        name: item.player.name,
        web_name: item.player.web_name ?? item.player.name,
        team: item.player.team,
        position: item.player.position,
        price: Number((item.player.fpl?.price ?? 0).toFixed(1)),
        projectedPts: item.projectedPts,
        isCaptain: item.player.id === planner.bestXI.captainId,
        isVice: item.player.id === planner.bestXI.viceCaptainId,
        opp: item.nextFixture?.opp ?? null,
        isHome: item.nextFixture?.is_home ?? null,
      }));

      const captainsJson = planner.captains.slice(0, 3).map((c) => ({
        id: c.player.id,
        web_name: c.player.web_name ?? c.player.name,
        team: c.player.team,
        projectedPts: c.projectedPts,
      }));

      const differentialsJson = planner.differentials.slice(0, 5).map((d) => ({
        id: d.player.id,
        web_name: d.player.web_name ?? d.player.name,
        team: d.player.team,
        ownership: d.player.fpl?.ownership ?? 0,
        projectedPts: d.projectedPts,
      }));

      if (beforeDeadline) {
        await sql`
          INSERT INTO fpl_gw_snapshots (
            season_id, gw, deadline_time, locked_at,
            formation, total_cost, projected_pts,
            captain_id, vice_id, xi_json, captains_json, differentials_json
          )
          VALUES (
            ${SEASON_ID}, ${gw}, ${deadlineIso}, NOW(),
            ${planner.bestXI.formation}, ${planner.bestXI.totalCost}, ${planner.bestXI.totalProjected},
            ${planner.bestXI.captainId}, ${planner.bestXI.viceCaptainId},
            ${JSON.stringify(xiItems)}::jsonb,
            ${JSON.stringify(captainsJson)}::jsonb,
            ${JSON.stringify(differentialsJson)}::jsonb
          )
          ON CONFLICT (season_id, gw) DO UPDATE SET
            deadline_time = EXCLUDED.deadline_time,
            locked_at = NOW(),
            formation = EXCLUDED.formation,
            total_cost = EXCLUDED.total_cost,
            projected_pts = EXCLUDED.projected_pts,
            captain_id = EXCLUDED.captain_id,
            vice_id = EXCLUDED.vice_id,
            xi_json = EXCLUDED.xi_json,
            captains_json = EXCLUDED.captains_json,
            differentials_json = EXCLUDED.differentials_json
          WHERE fpl_gw_snapshots.actual_pts IS NULL
        `;
      } else {
        await sql`
          INSERT INTO fpl_gw_snapshots (
            season_id, gw, deadline_time, locked_at,
            formation, total_cost, projected_pts,
            captain_id, vice_id, xi_json, captains_json, differentials_json
          )
          VALUES (
            ${SEASON_ID}, ${gw}, ${deadlineIso}, NOW(),
            ${planner.bestXI.formation}, ${planner.bestXI.totalCost}, ${planner.bestXI.totalProjected},
            ${planner.bestXI.captainId}, ${planner.bestXI.viceCaptainId},
            ${JSON.stringify(xiItems)}::jsonb,
            ${JSON.stringify(captainsJson)}::jsonb,
            ${JSON.stringify(differentialsJson)}::jsonb
          )
          ON CONFLICT (season_id, gw) DO NOTHING
        `;
      }
      syncedGw = gw;
    }

    // 4. Auto-grade any locked snapshots whose GW is now finished
    const ungradedRows = await sql`
      SELECT gw, captain_id, vice_id, xi_json
      FROM fpl_gw_snapshots
      WHERE season_id = ${SEASON_ID} AND actual_pts IS NULL
      ORDER BY gw ASC
    `;

    const gradedGws: number[] = [];

    for (const row of ungradedRows) {
      const gw = Number(row.gw);
      const ev = eventByGw.get(gw);
      if (!ev || !ev.finished) continue;

      const liveMap = await fetchLiveEventElements(gw);
      if (liveMap.size === 0) continue;

      const xi = (row.xi_json as SnapshotPlayerItem[]) ?? [];
      const capId = Number(row.captain_id);
      const viceId = Number(row.vice_id);

      const capMins = liveMap.get(capId)?.stats?.minutes ?? 0;
      const viceMins = liveMap.get(viceId)?.stats?.minutes ?? 0;
      const effectiveCaptainId =
        capMins > 0 ? capId : viceMins > 0 ? viceId : capId;

      let totalActual = 0;
      const breakdown: SnapshotActualItem[] = xi.map((p) => {
        const st = liveMap.get(p.id)?.stats;
        const minutes = Number(st?.minutes ?? 0);
        const rawPts = Number(st?.total_points ?? 0);
        const multiplier = p.id === effectiveCaptainId ? 2 : 1;
        const finalPts = rawPts * multiplier;
        totalActual += finalPts;

        return {
          id: p.id,
          web_name: p.web_name,
          position: p.position,
          minutes,
          rawPts,
          multiplier,
          finalPts,
          goals: Number(st?.goals_scored ?? 0),
          assists: Number(st?.assists ?? 0),
          cleanSheet: Number(st?.clean_sheets ?? 0),
          bonus: Number(st?.bonus ?? 0),
        };
      });

      const gwAvg =
        ev.average_entry_score != null ? Number(ev.average_entry_score) : null;

      await sql`
        UPDATE fpl_gw_snapshots
        SET
          actual_pts = ${totalActual},
          gw_average_pts = ${gwAvg},
          actual_breakdown_json = ${JSON.stringify(breakdown)}::jsonb,
          graded_at = NOW()
        WHERE season_id = ${SEASON_ID} AND gw = ${gw}
      `;
      gradedGws.push(gw);
    }

    // 5. Return all snapshots ordered newest first
    const snapshots = await sql`
      SELECT
        season_id,
        gw,
        deadline_time,
        locked_at,
        formation,
        total_cost,
        projected_pts,
        captain_id,
        vice_id,
        xi_json,
        captains_json,
        differentials_json,
        actual_pts,
        gw_average_pts,
        actual_breakdown_json,
        graded_at
      FROM fpl_gw_snapshots
      WHERE season_id = ${SEASON_ID}
      ORDER BY gw DESC
    `;

    return NextResponse.json(
      {
        seasonId: SEASON_ID,
        syncedGw,
        gradedGws,
        count: snapshots.length,
        snapshots,
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    );
  } catch (err) {
    console.error("Failed to sync/read FPL snapshots:", err);
    return NextResponse.json(
      { error: "Failed to sync/read FPL snapshots" },
      { status: 500 }
    );
  }
}