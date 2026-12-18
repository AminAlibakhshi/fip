import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

function loadDatabaseUrl() {
  if (process.env.DATABASE_URL) return process.env.DATABASE_URL;
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) {
    throw new Error(".env.local not found and DATABASE_URL is not set.");
  }
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    if (key === "DATABASE_URL") {
      return trimmed
        .slice(eq + 1)
        .trim()
        .replace(/^["']|["']$/g, "");
    }
  }
  throw new Error("DATABASE_URL not found in .env.local");
}

function readJson(fileName) {
  const fullPath = path.join(process.cwd(), "src", "data", fileName);
  return JSON.parse(fs.readFileSync(fullPath, "utf8"));
}

const SEASON_CONFIGS = [
  {
    id: "2425",
    league: "Premier League",
    label: "2024/25",
    shortLabel: "24/25",
    hasDefensiveStats: false,
    files: {
      players: "players_pl_2425.json",
      photos: "player_photos_pl_2425.json",
      roles: "role_metrics_pl_2425.json",
      similar: "similar_players_pl_2425.json",
    },
  },
  {
    id: "2526",
    league: "Premier League",
    label: "2025/26",
    shortLabel: "25/26",
    hasDefensiveStats: true,
    files: {
      players: "players_pl_2526.json",
      photos: "player_photos_pl_2526.json",
      roles: "role_metrics_pl_2526.json",
      similar: "similar_players_pl_2526.json",
    },
  },
];

async function runSchema(sql) {
  await sql`
    CREATE TABLE IF NOT EXISTS seasons (
      id TEXT PRIMARY KEY,
      league TEXT NOT NULL,
      label TEXT NOT NULL,
      short_label TEXT NOT NULL,
      has_defensive_stats BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS players (
      season_id TEXT NOT NULL REFERENCES seasons(id) ON DELETE CASCADE,
      player_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      web_name TEXT,
      team TEXT NOT NULL,
      position TEXT NOT NULL,
      age INTEGER,
      photo_url TEXT,
      source TEXT,
      PRIMARY KEY (season_id, player_id)
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS player_season_stats (
      season_id TEXT NOT NULL,
      player_id INTEGER NOT NULL,
      minutes INTEGER NOT NULL DEFAULT 0,
      starts INTEGER,
      goals INTEGER NOT NULL DEFAULT 0,
      assists INTEGER NOT NULL DEFAULT 0,
      xg DOUBLE PRECISION NOT NULL DEFAULT 0,
      xa DOUBLE PRECISION NOT NULL DEFAULT 0,
      xgi DOUBLE PRECISION NOT NULL DEFAULT 0,
      clean_sheets INTEGER NOT NULL DEFAULT 0,
      per90 JSONB NOT NULL DEFAULT '{}'::jsonb,
      percentiles JSONB,
      role_metrics JSONB,
      PRIMARY KEY (season_id, player_id),
      FOREIGN KEY (season_id, player_id) REFERENCES players(season_id, player_id) ON DELETE CASCADE
    )
  `;

  await sql`
    CREATE TABLE IF NOT EXISTS player_similarities (
      season_id TEXT NOT NULL,
      player_id INTEGER NOT NULL,
      similar_player_id INTEGER NOT NULL,
      similarity DOUBLE PRECISION NOT NULL,
      rank INTEGER NOT NULL,
      PRIMARY KEY (season_id, player_id, similar_player_id),
      FOREIGN KEY (season_id, player_id) REFERENCES players(season_id, player_id) ON DELETE CASCADE
    )
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_players_season_team ON players(season_id, team)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_players_season_pos ON players(season_id, position)`;
  await sql`CREATE INDEX IF NOT EXISTS idx_stats_season_minutes ON player_season_stats(season_id, minutes)`;
}

async function seedSeason(sql, cfg) {
  console.log(`\nSeeding PL ${cfg.label} (${cfg.id})...`);

  await sql`
    INSERT INTO seasons (id, league, label, short_label, has_defensive_stats)
    VALUES (${cfg.id}, ${cfg.league}, ${cfg.label}, ${cfg.shortLabel}, ${cfg.hasDefensiveStats})
    ON CONFLICT (id) DO UPDATE SET
      league = EXCLUDED.league,
      label = EXCLUDED.label,
      short_label = EXCLUDED.short_label,
      has_defensive_stats = EXCLUDED.has_defensive_stats
  `;

  const playersRaw = readJson(cfg.files.players);
  const players = Array.isArray(playersRaw) ? playersRaw : playersRaw.players ?? [];
  const photos = readJson(cfg.files.photos);
  const roles = readJson(cfg.files.roles);
  const similar = readJson(cfg.files.similar);

  const playerIds = new Set(players.map((p) => Number(p.id)));
  const CHUNK = 100;

  // 1. Seed players + stats in batches
  for (let i = 0; i < players.length; i += CHUNK) {
    const batch = players.slice(i, i + CHUNK);
    const pPayload = batch.map((p) => ({
      season_id: cfg.id,
      player_id: Number(p.id),
      name: p.name || p.web_name || `Player #${p.id}`,
      web_name: p.web_name ?? null,
      team: p.team,
      position: p.position,
      age: typeof p.age === "number" ? p.age : null,
      photo_url: photos[String(p.id)] ?? null,
      source: p.source ?? null,
    }));

    await sql`
      INSERT INTO players (season_id, player_id, name, web_name, team, position, age, photo_url, source)
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(pPayload)}::jsonb) AS x(
        season_id TEXT,
        player_id INTEGER,
        name TEXT,
        web_name TEXT,
        team TEXT,
        position TEXT,
        age INTEGER,
        photo_url TEXT,
        source TEXT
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

    const sPayload = batch.map((p) => ({
      season_id: cfg.id,
      player_id: Number(p.id),
      minutes: Number(p.minutes ?? 0),
      starts: typeof p.starts === "number" ? p.starts : null,
      goals: Number(p.goals ?? 0),
      assists: Number(p.assists ?? 0),
      xg: Number(p.xg ?? 0),
      xa: Number(p.xa ?? 0),
      xgi: Number(p.xgi ?? 0),
      clean_sheets: Number(p.clean_sheets ?? 0),
      per90: p.per90 ?? {},
      percentiles: p.percentiles ?? null,
      role_metrics: roles[String(p.id)] ?? null,
    }));

    await sql`
      INSERT INTO player_season_stats (
        season_id, player_id, minutes, starts, goals, assists,
        xg, xa, xgi, clean_sheets, per90, percentiles, role_metrics
      )
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(sPayload)}::jsonb) AS x(
        season_id TEXT,
        player_id INTEGER,
        minutes INTEGER,
        starts INTEGER,
        goals INTEGER,
        assists INTEGER,
        xg DOUBLE PRECISION,
        xa DOUBLE PRECISION,
        xgi DOUBLE PRECISION,
        clean_sheets INTEGER,
        per90 JSONB,
        percentiles JSONB,
        role_metrics JSONB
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
        role_metrics = EXCLUDED.role_metrics
    `;
  }

  // 2. Seed similarities
  const simRows = [];
  for (const [rawPid, entries] of Object.entries(similar)) {
    const pid = Number(rawPid);
    if (!playerIds.has(pid) || !Array.isArray(entries)) continue;
    entries.forEach((entry, idx) => {
      const simId = Number(entry.id);
      if (!playerIds.has(simId)) return;
      simRows.push({
        season_id: cfg.id,
        player_id: pid,
        similar_player_id: simId,
        similarity: Number(entry.similarity ?? 0),
        rank: idx + 1,
      });
    });
  }

  for (let i = 0; i < simRows.length; i += 250) {
    const batch = simRows.slice(i, i + 250);
    await sql`
      INSERT INTO player_similarities (season_id, player_id, similar_player_id, similarity, rank)
      SELECT * FROM jsonb_to_recordset(${JSON.stringify(batch)}::jsonb) AS x(
        season_id TEXT,
        player_id INTEGER,
        similar_player_id INTEGER,
        similarity DOUBLE PRECISION,
        rank INTEGER
      )
      ON CONFLICT (season_id, player_id, similar_player_id) DO UPDATE SET
        similarity = EXCLUDED.similarity,
        rank = EXCLUDED.rank
    `;
  }

  console.log(`  Done PL ${cfg.label}: ${players.length} players, ${simRows.length} similarity links.`);
}

async function main() {
  const databaseUrl = loadDatabaseUrl();
  const sql = neon(databaseUrl);

  console.log("Creating schema (if not exists)...");
  await runSchema(sql);

  for (const cfg of SEASON_CONFIGS) {
    await seedSeason(sql, cfg);
  }

  const counts = await sql`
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

  console.log("\n=== NEON VERIFICATION ===");
  console.log("Totals:", counts[0]);
  console.log("By season:", bySeason);
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});