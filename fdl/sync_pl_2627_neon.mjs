import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

const SEASON_ID = "2627";
const FPL_URL = "https://fantasy.premierleague.com/api/bootstrap-static/";
const FPL_FIXTURES_URL = "https://fantasy.premierleague.com/api/fixtures/";
const MIN_PCT_MINUTES = 270;
const POS_MAP = { 1: "GK", 2: "DEF", 3: "MID", 4: "FWD" };

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (fs.existsSync(envPath)) {
    const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (key === "DATABASE_URL") return val;
    }
  }
  throw new Error("DATABASE_URL not found in environment or .env.local");
}

const r1 = (n) => Math.round((Number(n) || 0) * 10) / 10;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;

function calcAge(birthDate) {
  if (!birthDate) return null;
  const ts = Date.parse(birthDate);
  if (Number.isNaN(ts)) return null;
  return Math.floor((Date.now() - ts) / (365.2425 * 86400 * 1000));
}

function percentileRank(val, sortedPool, invert = false) {
  if (!sortedPool.length) return 0;
  let below = 0;
  let equal = 0;
  for (const x of sortedPool) {
    if (x < val) below++;
    else if (x === val) equal++;
  }
  const raw = ((below + 0.5 * equal) / sortedPool.length) * 100;
  const pct = invert ? 100 - raw : raw;
  return Math.max(0, Math.min(99, Math.round(pct)));
}

function cosineSim(a, b) {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return (dot / (Math.sqrt(magA) * Math.sqrt(magB))) * 100;
}

async function main() {
  const start = Date.now();
  const databaseUrl = loadDatabaseUrl();
  const sql = neon(databaseUrl);

  console.log("Fetching live FPL bootstrap-static & fixtures...");
  const [bootRes, fixRes] = await Promise.all([
    fetch(FPL_URL, { headers: { "User-Agent": "FIP-FDL-Sync/1.0" } }),
    fetch(FPL_FIXTURES_URL, { headers: { "User-Agent": "FIP-FDL-Sync/1.0" } }),
  ]);
  if (!bootRes.ok) throw new Error(`FPL bootstrap HTTP ${bootRes.status}`);
  if (!fixRes.ok) throw new Error(`FPL fixtures HTTP ${fixRes.status}`);

  const [data, fixtures] = await Promise.all([bootRes.json(), fixRes.json()]);

  const teamsById = new Map(data.teams.map((t) => [t.id, t.name]));
  const teamShortById = new Map(data.teams.map((t) => [t.id, t.short_name]));

  const currentEvent =
    data.events.find((e) => e.is_current) ||
    data.events.filter((e) => e.finished).at(-1) ||
    null;
  const nextEvent = data.events.find((e) => e.is_next) || null;
  const currentGw = currentEvent ? currentEvent.id : null;
  const nextGw = nextEvent ? nextEvent.id : currentGw ? currentGw + 1 : 1;

  // Build real Last-5-Match form per team from finished fixtures
  const teamHistory = new Map();
  for (const t of data.teams) teamHistory.set(t.id, []);

  const finished = fixtures
    .filter((f) => f.finished && f.team_h_score != null && f.team_a_score != null)
    .sort((a, b) => (a.event || 0) - (b.event || 0) || a.id - b.id);

  for (const f of finished) {
    const hs = Number(f.team_h_score);
    const as = Number(f.team_a_score);
    const hRes = hs > as ? "W" : hs === as ? "D" : "L";
    const aRes = as > hs ? "W" : as === hs ? "D" : "L";
    const hPts = hs > as ? 3 : hs === as ? 1 : 0;
    const aPts = as > hs ? 3 : as === hs ? 1 : 0;

    teamHistory.get(f.team_h)?.push({ res: hRes, pts: hPts, gf: hs, ga: as });
    teamHistory.get(f.team_a)?.push({ res: aRes, pts: aPts, gf: as, ga: hs });
  }

  const teamFormMap = new Map();
  for (const [teamId, hist] of teamHistory.entries()) {
    const last5 = hist.slice(-5);
    teamFormMap.set(teamId, {
      last5: last5.map((m) => m.res).join(""),
      pts5: last5.reduce((s, m) => s + m.pts, 0),
      gf5: last5.reduce((s, m) => s + m.gf, 0),
      ga5: last5.reduce((s, m) => s + m.ga, 0),
      played5: last5.length,
    });
  }

  // Build upcoming 5 fixtures per team with opponent's real Last-5 form
  const teamFixtures = new Map();
  for (const t of data.teams) teamFixtures.set(t.id, []);

  const upcoming = fixtures
    .filter((f) => !f.finished && f.event != null && f.event >= nextGw)
    .sort((a, b) => a.event - b.event || a.id - b.id);

  for (const f of upcoming) {
    const hList = teamFixtures.get(f.team_h);
    const awayForm = teamFormMap.get(f.team_a) || { last5: "", pts5: 7, gf5: 6, ga5: 6 };
    if (hList && hList.length < 5) {
      hList.push({
        gw: Number(f.event),
        opp: teamShortById.get(f.team_a) || "OPP",
        is_home: true,
        fdr: Number(f.team_h_difficulty) || 3,
        opp_last5: awayForm.last5,
        opp_pts5: awayForm.pts5,
        opp_gf5: awayForm.gf5,
        opp_ga5: awayForm.ga5,
      });
    }

    const aList = teamFixtures.get(f.team_a);
    const homeForm = teamFormMap.get(f.team_h) || { last5: "", pts5: 7, gf5: 6, ga5: 6 };
    if (aList && aList.length < 5) {
      aList.push({
        gw: Number(f.event),
        opp: teamShortById.get(f.team_h) || "OPP",
        is_home: false,
        fdr: Number(f.team_a_difficulty) || 3,
        opp_last5: homeForm.last5,
        opp_pts5: homeForm.pts5,
        opp_gf5: homeForm.gf5,
        opp_ga5: homeForm.ga5,
      });
    }
  }

  console.log(
    `Loaded ${data.elements.length} players | Finished matches: ${finished.length} | Current GW: ${currentGw ?? "N/A"} | Next GW: ${nextGw}`
  );

  // 1. Ensure schema columns exist
  await sql`ALTER TABLE seasons ADD COLUMN IF NOT EXISTS current_gw INTEGER`;
  await sql`ALTER TABLE seasons ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT NOW()`;
  await sql`ALTER TABLE player_season_stats ADD COLUMN IF NOT EXISTS fpl_metrics JSONB DEFAULT '{}'::jsonb`;

  // 2. Transform players
  const players = data.elements.map((el) => {
    const position = POS_MAP[el.element_type] || "MID";
    const team = teamsById.get(el.team) || "Unknown";
    const minutes = Number(el.minutes) || 0;
    const n90 = minutes > 0 ? minutes / 90 : 0;

    const goals = Number(el.goals_scored) || 0;
    const assists = Number(el.assists) || 0;
    const xg = r2(parseFloat(el.expected_goals) || 0);
    const xa = r2(parseFloat(el.expected_assists) || 0);
    const xgi = r2(parseFloat(el.expected_goal_involvements) || xg + xa);
    const cleanSheets = Number(el.clean_sheets) || 0;

    const saves = Number(el.saves) || 0;
    const goalsConceded = Number(el.goals_conceded) || 0;
    const xgc = r2(parseFloat(el.expected_goals_conceded) || 0);
    const goalsPrevented = r2(xgc - goalsConceded);
    const penaltiesSaved = Number(el.penalties_saved) || 0;
    const bps = Number(el.bps) || 0;
    const yellowCards = Number(el.yellow_cards) || 0;
    const redCards = Number(el.red_cards) || 0;
    const tackles = Number(el.tackles) || 0;
    const recoveries = Number(el.recoveries) || 0;
    const cbi = Number(el.clearances_blocks_interceptions) || 0;
    const defCon = Number(el.defensive_contribution) || 0;

    const per90 = {
      goals_p90: n90 > 0 ? r2(goals / n90) : 0,
      assists_p90: n90 > 0 ? r2(assists / n90) : 0,
      xg_p90: n90 > 0 ? r2(xg / n90) : 0,
      xa_p90: n90 > 0 ? r2(xa / n90) : 0,
      xgi_p90: n90 > 0 ? r2(xgi / n90) : 0,
    };

    const defconP90 = n90 > 0 ? r2(defCon / n90) : 0;
    const rolePer90 = {
      saves_p90: n90 > 0 ? r2(saves / n90) : 0,
      goals_conceded_p90: n90 > 0 ? r2(goalsConceded / n90) : 0,
      xgc_p90: n90 > 0 ? r2(xgc / n90) : 0,
      goals_prevented_p90: n90 > 0 ? r2(goalsPrevented / n90) : 0,
      clean_sheets_p90: n90 > 0 ? r2(cleanSheets / n90) : 0,
      bps_p90: n90 > 0 ? r2(bps / n90) : 0,
      tackles_p90: n90 > 0 ? r2(tackles / n90) : 0,
      recoveries_p90: n90 > 0 ? r2(recoveries / n90) : 0,
      cbi_p90: n90 > 0 ? r2(cbi / n90) : 0,
      defcon_p90: defconP90,
      defensive_contribution_p90: defconP90,
    };

    const price = r1((Number(el.now_cost) || 0) / 10);
    const ownTeamForm = teamFormMap.get(el.team) || { last5: "", pts5: 7, gf5: 6, ga5: 6 };

    const fplMetrics = {
      price,
      ownership: r1(parseFloat(el.selected_by_percent) || 0),
      form: r1(parseFloat(el.form) || 0),
      total_points: Number(el.total_points) || 0,
      event_points: Number(el.event_points) || 0,
      points_per_game: r1(parseFloat(el.points_per_game) || 0),
      ep_next: r1(parseFloat(el.ep_next) || 0),
      value_season: r1(parseFloat(el.value_season) || 0),
      xgi_per_m: price > 0 ? r2(xgi / price) : 0,
      xgi_p90_per_m: price > 0 ? r3(per90.xgi_p90 / price) : 0,
      status: el.status || "a",
      chance_of_playing: el.chance_of_playing_next_round ?? 100,
      news: el.news || "",
      transfers_in_event: Number(el.transfers_in_event) || 0,
      transfers_out_event: Number(el.transfers_out_event) || 0,
      net_transfers_event: (Number(el.transfers_in_event) || 0) - (Number(el.transfers_out_event) || 0),
      cost_change_event: r1((Number(el.cost_change_event) || 0) / 10),
      cost_change_start: r1((Number(el.cost_change_start) || 0) / 10),
      penalties_order: el.penalties_order ?? null,
      corners_order: el.corners_and_indirect_freekicks_order ?? null,
      freekicks_order: el.direct_freekicks_order ?? null,
      ict_index: r1(parseFloat(el.ict_index) || 0),
      bonus: Number(el.bonus) || 0,
      team_last5: ownTeamForm.last5,
      team_pts5: ownTeamForm.pts5,
      team_gf5: ownTeamForm.gf5,
      team_ga5: ownTeamForm.ga5,
      next_gw: nextGw,
      next_fixtures: teamFixtures.get(el.team) || [],
    };

    const fullName = `${el.first_name || ""} ${el.second_name || ""}`.trim() || el.web_name;
    const photoUrl = el.code
      ? `https://resources.premierleague.com/premierleague/photos/players/250x250/p${el.code}.png`
      : null;

    return {
      player_id: Number(el.id),
      name: fullName,
      web_name: el.web_name || fullName,
      team,
      position,
      age: calcAge(el.birth_date),
      photo_url: photoUrl,
      source: "fpl_live_2627",
      minutes,
      starts: Number(el.starts) || 0,
      goals,
      assists,
      xg,
      xa,
      xgi,
      clean_sheets: cleanSheets,
      per90,
      percentiles: { goals_p90: 0, assists_p90: 0, xg_p90: 0, xa_p90: 0, xgi_p90: 0 },
      role_metrics: {
        saves,
        goals_conceded: goalsConceded,
        xgc,
        goals_prevented: goalsPrevented,
        penalties_saved: penaltiesSaved,
        clean_sheets: cleanSheets,
        bps,
        yellow_cards: yellowCards,
        red_cards: redCards,
        tackles,
        recoveries,
        cbi,
        defensive_contribution: defCon,
        per90: rolePer90,
        percentiles: {},
      },
      fpl_metrics: fplMetrics,
    };
  });

  // 3. Compute within-position percentiles
  const mainKeys = ["goals_p90", "assists_p90", "xg_p90", "xa_p90", "xgi_p90"];
  const roleKeys = [
    ["saves_p90", false],
    ["goals_conceded_p90", true],
    ["xgc_p90", true],
    ["goals_prevented_p90", false],
    ["clean_sheets_p90", false],
    ["bps_p90", false],
    ["tackles_p90", false],
    ["recoveries_p90", false],
    ["cbi_p90", false],
    ["defcon_p90", false],
  ];

  for (const pos of ["GK", "DEF", "MID", "FWD"]) {
    const pool = players.filter((p) => p.position === pos && p.minutes >= MIN_PCT_MINUTES);
    const mainDist = {};
    for (const k of mainKeys) {
      mainDist[k] = pool.map((p) => p.per90[k]).sort((a, b) => a - b);
    }
    const roleDist = {};
    for (const [k] of roleKeys) {
      roleDist[k] = pool.map((p) => p.role_metrics.per90[k]).sort((a, b) => a - b);
    }

    for (const p of players) {
      if (p.position !== pos) continue;
      if (p.minutes < MIN_PCT_MINUTES) {
        for (const [k] of roleKeys) p.role_metrics.percentiles[k] = 0;
        continue;
      }
      for (const k of mainKeys) {
        p.percentiles[k] = percentileRank(p.per90[k], mainDist[k], false);
      }
      for (const [k, inv] of roleKeys) {
        p.role_metrics.percentiles[k] = percentileRank(p.role_metrics.per90[k], roleDist[k], inv);
      }
    }
  }

  // 4. Compute top-6 similar players per position
  const similarities = [];
  for (const pos of ["GK", "DEF", "MID", "FWD"]) {
    const pool = players.filter((p) => p.position === pos && p.minutes >= MIN_PCT_MINUTES);
    const vectors = pool.map((p) =>
      pos === "GK"
        ? [
            p.role_metrics.percentiles.saves_p90,
            p.role_metrics.percentiles.goals_prevented_p90,
            p.role_metrics.percentiles.clean_sheets_p90,
            p.role_metrics.percentiles.goals_conceded_p90,
            p.role_metrics.percentiles.xgc_p90,
            p.role_metrics.percentiles.bps_p90,
          ]
        : [
            p.percentiles.goals_p90,
            p.percentiles.assists_p90,
            p.percentiles.xg_p90,
            p.percentiles.xa_p90,
            p.percentiles.xgi_p90,
            p.role_metrics.percentiles.tackles_p90,
            p.role_metrics.percentiles.recoveries_p90,
            p.role_metrics.percentiles.cbi_p90,
            p.role_metrics.percentiles.defcon_p90,
            p.role_metrics.percentiles.bps_p90,
          ]
    );

    for (let i = 0; i < pool.length; i++) {
      const scored = [];
      for (let j = 0; j < pool.length; j++) {
        if (i === j) continue;
        scored.push({
          similar_player_id: pool[j].player_id,
          similarity: r1(cosineSim(vectors[i], vectors[j])),
        });
      }
      scored.sort((a, b) => b.similarity - a.similarity);
      scored.slice(0, 6).forEach((item, idx) => {
        similarities.push({
          player_id: pool[i].player_id,
          similar_player_id: item.similar_player_id,
          similarity: item.similarity,
          rank: idx + 1,
        });
      });
    }
  }

  // 5. Upsert season row
  await sql`
    INSERT INTO seasons (id, league, label, short_label, has_defensive_stats, current_gw, updated_at)
    VALUES (${SEASON_ID}, 'Premier League', 'Premier League 2026/27', 'PL 26/27', true, ${currentGw}, NOW())
    ON CONFLICT (id) DO UPDATE SET
      league = EXCLUDED.league,
      label = EXCLUDED.label,
      short_label = EXCLUDED.short_label,
      has_defensive_stats = EXCLUDED.has_defensive_stats,
      current_gw = EXCLUDED.current_gw,
      updated_at = NOW()
  `;

  // 6. Batch upsert players & stats
  const CHUNK = 100;
  for (let i = 0; i < players.length; i += CHUNK) {
    const batch = players.slice(i, i + CHUNK);
    await sql`
      INSERT INTO players (season_id, player_id, name, web_name, team, position, age, photo_url, source)
      SELECT * FROM UNNEST(
        ${batch.map(() => SEASON_ID)}::text[],
        ${batch.map((p) => p.player_id)}::int[],
        ${batch.map((p) => p.name)}::text[],
        ${batch.map((p) => p.web_name)}::text[],
        ${batch.map((p) => p.team)}::text[],
        ${batch.map((p) => p.position)}::text[],
        ${batch.map((p) => p.age)}::int[],
        ${batch.map((p) => p.photo_url)}::text[],
        ${batch.map((p) => p.source)}::text[]
      )
      ON CONFLICT (season_id, player_id) DO UPDATE SET
        name = EXCLUDED.name,
        web_name = EXCLUDED.web_name,
        team = EXCLUDED.team,
        position = EXCLUDED.position,
        age = EXCLUDED.age,
        photo_url = EXCLUDED.photo_url,
        source = EXCLUDED.source
    `;

    await sql`
      INSERT INTO player_season_stats (
        season_id, player_id, minutes, starts, goals, assists, xg, xa, xgi,
        clean_sheets, per90, percentiles, role_metrics, fpl_metrics
      )
      SELECT * FROM UNNEST(
        ${batch.map(() => SEASON_ID)}::text[],
        ${batch.map((p) => p.player_id)}::int[],
        ${batch.map((p) => p.minutes)}::int[],
        ${batch.map((p) => p.starts)}::int[],
        ${batch.map((p) => p.goals)}::int[],
        ${batch.map((p) => p.assists)}::int[],
        ${batch.map((p) => p.xg)}::double precision[],
        ${batch.map((p) => p.xa)}::double precision[],
        ${batch.map((p) => p.xgi)}::double precision[],
        ${batch.map((p) => p.clean_sheets)}::int[],
        ${batch.map((p) => JSON.stringify(p.per90))}::jsonb[],
        ${batch.map((p) => JSON.stringify(p.percentiles))}::jsonb[],
        ${batch.map((p) => JSON.stringify(p.role_metrics))}::jsonb[],
        ${batch.map((p) => JSON.stringify(p.fpl_metrics))}::jsonb[]
      )
      ON CONFLICT (season_id, player_id) DO UPDATE SET
        minutes = EXCLUDED.minutes,
        starts = EXCLUDED.starts,
        goals = EXCLUDED.goals,
        assists = EXCLUDED.assists,
        xg = EXCLUDED.xg,
        xa = EXCLUDED.xa,
        xgi = EXCLUDED.xgi,
        clean_sheets = EXCLUDED.clean_sheets,
        per90 = EXCLUDED.per90,
        percentiles = EXCLUDED.percentiles,
        role_metrics = EXCLUDED.role_metrics,
        fpl_metrics = EXCLUDED.fpl_metrics
    `;
  }

  // 7. Refresh similarities for 2627
  await sql`DELETE FROM player_similarities WHERE season_id = ${SEASON_ID}`;
  const SIM_CHUNK = 250;
  for (let i = 0; i < similarities.length; i += SIM_CHUNK) {
    const batch = similarities.slice(i, i + SIM_CHUNK);
    await sql`
      INSERT INTO player_similarities (season_id, player_id, similar_player_id, similarity, rank)
      SELECT * FROM UNNEST(
        ${batch.map(() => SEASON_ID)}::text[],
        ${batch.map((s) => s.player_id)}::int[],
        ${batch.map((s) => s.similar_player_id)}::int[],
        ${batch.map((s) => s.similarity)}::double precision[],
        ${batch.map((s) => s.rank)}::int[]
      )
      ON CONFLICT (season_id, player_id, similar_player_id) DO UPDATE SET
        similarity = EXCLUDED.similarity,
        rank = EXCLUDED.rank
    `;
  }

  const ms = Date.now() - start;
  console.log(
    `✅ Synced PL 26/27 (GW ${currentGw}, Next GW ${nextGw}) -> ${players.length} players + opponent L5 form in ${ms}ms`
  );
}

main().catch((err) => {
  console.error("❌ Sync failed:", err);
  process.exit(1);
});