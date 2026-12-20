import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

const HISTORICAL_SEASONS = [
  {
    id: "2324",
    folder: "2023-24",
    label: "2023/24",
    shortLabel: "23/24",
    source: "fpl_2023_24",
  },
  {
    id: "2223",
    folder: "2022-23",
    label: "2022/23",
    shortLabel: "22/23",
    source: "fpl_2022_23",
  },
];

const BASE_RAW =
  "https://raw.githubusercontent.com/vaastav/Fantasy-Premier-League/master/data";

const POS_MAP = {
  1: "GK",
  2: "DEF",
  3: "MID",
  4: "FWD",
};

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const next = clean[i + 1];
    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ",") {
        row.push(field);
        field = "";
      } else if (ch === "\n") {
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
      } else if (ch === "\r") {
        // skip CR
      } else {
        field += ch;
      }
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  const headers = rows[0].map((h) => h.trim());
  return rows
    .slice(1)
    .filter((r) => r.length >= headers.length && r.some((v) => v.trim() !== ""))
    .map((r) => {
      const obj = {};
      for (let i = 0; i < headers.length; i++) {
        obj[headers[i]] = (r[i] ?? "").trim();
      }
      return obj;
    });
}

function toNum(v) {
  const n = Number(String(v ?? "").replace(/,/g, "").trim());
  return Number.isFinite(n) ? n : 0;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

function round1(v) {
  return Math.round(v * 10) / 10;
}

function computePercentile(value, sortedAsc, invert = false) {
  const n = sortedAsc.length;
  if (n === 0) return 50;
  let less = 0;
  let equal = 0;
  for (const x of sortedAsc) {
    if (x < value) less++;
    else if (x === value) equal++;
  }
  const raw = ((less + 0.5 * equal) / n) * 100;
  const pct = invert ? 100 - raw : raw;
  return round1(Math.max(0, Math.min(100, pct)));
}

function cosineSimilarity(a, b) {
  let dot = 0;
  let magA = 0;
  let magB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    magA += a[i] * a[i];
    magB += b[i] * b[i];
  }
  if (magA === 0 || magB === 0) return 0;
  return dot / (Math.sqrt(magA) * Math.sqrt(magB));
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching ${url}`);
  }
  return await res.text();
}

async function seedSeason(sql, cfg) {
  const t0 = Date.now();
  console.log(`\nFetching PL ${cfg.label} from vaastav/Fantasy-Premier-League...`);

  const [playersCsv, teamsCsv] = await Promise.all([
    fetchText(`${BASE_RAW}/${cfg.folder}/players_raw.csv`),
    fetchText(`${BASE_RAW}/${cfg.folder}/teams.csv`),
  ]);

  const teamRows = parseCsv(teamsCsv);
  const teamMap = new Map();
  for (const t of teamRows) {
    teamMap.set(Number(t.id), t.name);
  }

  const rawRows = parseCsv(playersCsv);
  const players = [];

  for (const r of rawRows) {
    const minutes = Math.round(toNum(r.minutes));
    if (minutes <= 0) continue; // match 24/25 & 25/26 active player scope

    const id = Math.round(toNum(r.id));
    const position = POS_MAP[Math.round(toNum(r.element_type))];
    if (!id || !position) continue;

    const firstName = (r.first_name || "").trim();
    const secondName = (r.second_name || "").trim();
    const webName = (r.web_name || secondName || firstName).trim();
    const fullName = `${firstName} ${secondName}`.trim() || webName;
    const team = teamMap.get(Math.round(toNum(r.team))) || "Unknown";
    const code = Math.round(toNum(r.code));
    const photoUrl = code
      ? `https://resources.premierleague.com/premierleague/photos/players/250x250/p${code}.png`
      : null;

    const starts = Math.round(toNum(r.starts));
    const goals = Math.round(toNum(r.goals_scored));
    const assists = Math.round(toNum(r.assists));
    const xg = round2(toNum(r.expected_goals));
    const xa = round2(toNum(r.expected_assists));
    const xgi = round2(toNum(r.expected_goal_involvements) || xg + xa);
    const cleanSheets = Math.round(toNum(r.clean_sheets));
    const goalsConceded = Math.round(toNum(r.goals_conceded));
    const xgc = round2(toNum(r.expected_goals_conceded));
    const saves = Math.round(toNum(r.saves));
    const penaltiesSaved = Math.round(toNum(r.penalties_saved));
    const bps = Math.round(toNum(r.bps));
    const yellowCards = Math.round(toNum(r.yellow_cards));
    const redCards = Math.round(toNum(r.red_cards));

    const factor = 90 / minutes;
    const per90 = {
      goals_p90: round2(goals * factor),
      assists_p90: round2(assists * factor),
      xg_p90: round2(xg * factor),
      xa_p90: round2(xa * factor),
      xgi_p90: round2(xgi * factor),
    };

    const roleMetrics = {
      saves,
      goals_conceded: goalsConceded,
      xgc,
      goals_prevented: 0,
      penalties_saved: penaltiesSaved,
      clean_sheets: cleanSheets,
      bps,
      yellow_cards: yellowCards,
      red_cards: redCards,
      tackles: 0,
      recoveries: 0,
      cbi: 0,
      defensive_contribution: 0,
      per90: {
        saves_p90: round2(saves * factor),
        goals_conceded_p90: round2(goalsConceded * factor),
        xgc_p90: round2(xgc * factor),
        goals_prevented_p90: 0,
        clean_sheets_p90: round2(cleanSheets * factor),
        bps_p90: round2(bps * factor),
        tackles_p90: 0,
        recoveries_p90: 0,
        cbi_p90: 0,
        defcon_p90: 0,
      },
      percentiles: {},
    };

    const fplMetrics = {
      price: round1(toNum(r.now_cost) / 10),
      ownership: round1(toNum(r.selected_by_percent)),
      total_points: Math.round(toNum(r.total_points)),
      form: round1(toNum(r.form)),
      points_per_game: round1(toNum(r.points_per_game)),
      ep_next: 0,
      ict_index: round1(toNum(r.ict_index)),
      influence: round1(toNum(r.influence)),
      creativity: round1(toNum(r.creativity)),
      threat: round1(toNum(r.threat)),
      status: r.status || "a",
      news: r.news || "",
    };

    players.push({
      id,
      name: fullName,
      web_name: webName,
      team,
      position,
      age: null,
      photo_url: photoUrl,
      minutes,
      starts,
      goals,
      assists,
      xg,
      xa,
      xgi,
      clean_sheets: cleanSheets,
      per90,
      percentiles: {},
      role_metrics: roleMetrics,
      fpl_metrics: fplMetrics,
    });
  }

  // Within-position percentiles (pool: minutes >= 270)
  const CORE_KEYS = ["goals_p90", "assists_p90", "xg_p90", "xa_p90", "xgi_p90"];
  const ROLE_KEYS = [
    { key: "saves_p90", invert: false },
    { key: "goals_conceded_p90", invert: true },
    { key: "xgc_p90", invert: true },
    { key: "goals_prevented_p90", invert: false },
    { key: "clean_sheets_p90", invert: false },
    { key: "bps_p90", invert: false },
    { key: "tackles_p90", invert: false },
    { key: "recoveries_p90", invert: false },
    { key: "cbi_p90", invert: false },
    { key: "defcon_p90", invert: false },
  ];

  const byPos = new Map();
  for (const p of players) {
    if (!byPos.has(p.position)) byPos.set(p.position, []);
    byPos.get(p.position).push(p);
  }

  for (const [, posPlayers] of byPos.entries()) {
    const pool = posPlayers.filter((p) => p.minutes >= 270);
    const refPool = pool.length >= 10 ? pool : posPlayers;

    const coreDist = {};
    for (const key of CORE_KEYS) {
      coreDist[key] = refPool.map((p) => p.per90[key]).sort((a, b) => a - b);
    }
    const roleDist = {};
    for (const { key } of ROLE_KEYS) {
      roleDist[key] = refPool
        .map((p) => p.role_metrics.per90[key])
        .sort((a, b) => a - b);
    }

    for (const p of posPlayers) {
      for (const key of CORE_KEYS) {
        p.percentiles[key] = computePercentile(p.per90[key], coreDist[key], false);
      }
      for (const { key, invert } of ROLE_KEYS) {
        p.role_metrics.percentiles[key] = computePercentile(
          p.role_metrics.per90[key],
          roleDist[key],
          invert
        );
      }
    }
  }

  // Compute Top-6 within-position cosine similarities (minutes >= 450)
  const simRows = [];
  for (const [pos, posPlayers] of byPos.entries()) {
    const eligible = posPlayers.filter((p) => p.minutes >= 450);
    const vecs = eligible.map((p) => {
      if (pos === "GK") {
        return [
          p.role_metrics.percentiles.saves_p90 ?? 50,
          p.role_metrics.percentiles.xgc_p90 ?? 50,
          p.role_metrics.percentiles.goals_conceded_p90 ?? 50,
          p.role_metrics.percentiles.clean_sheets_p90 ?? 50,
          p.role_metrics.percentiles.bps_p90 ?? 50,
        ];
      }
      return [
        p.percentiles.goals_p90 ?? 50,
        p.percentiles.assists_p90 ?? 50,
        p.percentiles.xg_p90 ?? 50,
        p.percentiles.xa_p90 ?? 50,
        p.percentiles.xgi_p90 ?? 50,
        p.role_metrics.percentiles.clean_sheets_p90 ?? 50,
        p.role_metrics.percentiles.xgc_p90 ?? 50,
        p.role_metrics.percentiles.bps_p90 ?? 50,
      ];
    });

    for (let i = 0; i < eligible.length; i++) {
      const scored = [];
      for (let j = 0; j < eligible.length; j++) {
        if (i === j) continue;
        const sim = cosineSimilarity(vecs[i], vecs[j]);
        scored.push({ id: eligible[j].id, sim: round2(sim * 100) });
      }
      scored.sort((a, b) => b.sim - a.sim);
      const top6 = scored.slice(0, 6);
      top6.forEach((s, idx) => {
        simRows.push({
          player_id: eligible[i].id,
          similar_player_id: s.id,
          similarity: s.sim,
          rank: idx + 1,
        });
      });
    }
  }

  // Upsert into Neon
  await sql`
    INSERT INTO seasons (id, league, label, short_label, has_defensive_stats, current_gw, updated_at)
    VALUES (${cfg.id}, 'PL', ${cfg.label}, ${cfg.shortLabel}, FALSE, 38, NOW())
    ON CONFLICT (id) DO UPDATE SET
      league = EXCLUDED.league,
      label = EXCLUDED.label,
      short_label = EXCLUDED.short_label,
      has_defensive_stats = EXCLUDED.has_defensive_stats,
      current_gw = EXCLUDED.current_gw,
      updated_at = NOW()
  `;

  // Clean existing rows for idempotency
  await sql`DELETE FROM player_similarities WHERE season_id = ${cfg.id}`;
  await sql`DELETE FROM player_season_stats WHERE season_id = ${cfg.id}`;
  await sql`DELETE FROM players WHERE season_id = ${cfg.id}`;

  const pIds = players.map((p) => p.id);
  const pNames = players.map((p) => p.name);
  const pWebNames = players.map((p) => p.web_name);
  const pTeams = players.map((p) => p.team);
  const pPos = players.map((p) => p.position);
  const pPhotos = players.map((p) => p.photo_url);
  const pSources = players.map(() => cfg.source);

  await sql`
    INSERT INTO players (season_id, player_id, name, web_name, team, position, age, photo_url, source)
    SELECT ${cfg.id}, v.player_id, v.name, v.web_name, v.team, v.position, NULL, v.photo_url, v.source
    FROM UNNEST(
      ${pIds}::int[],
      ${pNames}::text[],
      ${pWebNames}::text[],
      ${pTeams}::text[],
      ${pPos}::text[],
      ${pPhotos}::text[],
      ${pSources}::text[]
    ) AS v(player_id, name, web_name, team, position, photo_url, source)
  `;

  const sMinutes = players.map((p) => p.minutes);
  const sStarts = players.map((p) => p.starts);
  const sGoals = players.map((p) => p.goals);
  const sAssists = players.map((p) => p.assists);
  const sXg = players.map((p) => p.xg);
  const sXa = players.map((p) => p.xa);
  const sXgi = players.map((p) => p.xgi);
  const sCs = players.map((p) => p.clean_sheets);
  const sPer90 = players.map((p) => JSON.stringify(p.per90));
  const sPct = players.map((p) => JSON.stringify(p.percentiles));
  const sRole = players.map((p) => JSON.stringify(p.role_metrics));
  const sFpl = players.map((p) => JSON.stringify(p.fpl_metrics));

  await sql`
    INSERT INTO player_season_stats (
      season_id, player_id, minutes, starts, goals, assists,
      xg, xa, xgi, clean_sheets, per90, percentiles, role_metrics, fpl_metrics
    )
    SELECT
      ${cfg.id}, v.player_id, v.minutes, v.starts, v.goals, v.assists,
      v.xg, v.xa, v.xgi, v.clean_sheets,
      v.per90::jsonb, v.percentiles::jsonb, v.role_metrics::jsonb, v.fpl_metrics::jsonb
    FROM UNNEST(
      ${pIds}::int[],
      ${sMinutes}::int[],
      ${sStarts}::int[],
      ${sGoals}::int[],
      ${sAssists}::int[],
      ${sXg}::double precision[],
      ${sXa}::double precision[],
      ${sXgi}::double precision[],
      ${sCs}::int[],
      ${sPer90}::text[],
      ${sPct}::text[],
      ${sRole}::text[],
      ${sFpl}::text[]
    ) AS v(
      player_id, minutes, starts, goals, assists,
      xg, xa, xgi, clean_sheets, per90, percentiles, role_metrics, fpl_metrics
    )
  `;

  if (simRows.length > 0) {
    const simPid = simRows.map((s) => s.player_id);
    const simTarget = simRows.map((s) => s.similar_player_id);
    const simScore = simRows.map((s) => s.similarity);
    const simRank = simRows.map((s) => s.rank);

    await sql`
      INSERT INTO player_similarities (season_id, player_id, similar_player_id, similarity, rank)
      SELECT ${cfg.id}, v.player_id, v.similar_player_id, v.similarity, v.rank
      FROM UNNEST(
        ${simPid}::int[],
        ${simTarget}::int[],
        ${simScore}::double precision[],
        ${simRank}::int[]
      ) AS v(player_id, similar_player_id, similarity, rank)
    `;
  }

  const topScorers = [...players]
    .sort((a, b) => b.goals - a.goals)
    .slice(0, 3)
    .map((p) => `${p.web_name} (${p.team}: ${p.goals}G, ${p.xg} xG)`)
    .join(" | ");

  console.log(
    `✅ Seeded PL ${cfg.label} -> ${players.length} players, ${simRows.length} similarities in ${Date.now() - t0}ms`
  );
  console.log(`   Top scorers: ${topScorers}`);
}

async function main() {
  loadEnvLocal();
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL not found in .env.local");
  }
  const sql = neon(process.env.DATABASE_URL);
  for (const cfg of HISTORICAL_SEASONS) {
    await seedSeason(sql, cfg);
  }
}

main().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});