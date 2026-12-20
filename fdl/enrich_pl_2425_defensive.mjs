import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";

const SCORE_PAGE_URL =
  "https://data.scorenetwork.org/soccer/epl-player-stats-2425.html";
const FALLBACK_CSV_URL =
  "https://data.scorenetwork.org/data/epl_player_stats_24_25.csv";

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

function normText(s) {
  return String(s ?? "")
    .replace(/[øØ]/g, "o")
    .replace(/[łŁ]/g, "l")
    .replace(/[đĐðÐ]/g, "d")
    .replace(/[ß]/g, "ss")
    .replace(/[ıİ]/g, "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function canonClub(club) {
  const n = normText(club);
  if (n.includes("arsenal")) return "arsenal";
  if (n.includes("aston villa")) return "aston villa";
  if (n.includes("bournemouth")) return "bournemouth";
  if (n.includes("brentford")) return "brentford";
  if (n.includes("brighton")) return "brighton";
  if (n.includes("chelsea")) return "chelsea";
  if (n.includes("crystal palace")) return "crystal palace";
  if (n.includes("everton")) return "everton";
  if (n.includes("fulham")) return "fulham";
  if (n.includes("ipswich")) return "ipswich";
  if (n.includes("leicester")) return "leicester";
  if (n.includes("liverpool")) return "liverpool";
  if (n.includes("man city") || n.includes("manchester city")) return "man city";
  if (
    n.includes("man utd") ||
    n.includes("manchester united") ||
    n.includes("man united")
  )
    return "man utd";
  if (n.includes("newcastle")) return "newcastle";
  if (n.includes("nott") || n.includes("forest")) return "nottm forest";
  if (n.includes("southampton")) return "southampton";
  if (n.includes("spurs") || n.includes("tottenham")) return "spurs";
  if (n.includes("west ham")) return "west ham";
  if (n.includes("wolves") || n.includes("wolverhampton")) return "wolves";
  return n;
}

function tokenKey(name) {
  return normText(name).split(" ").filter(Boolean).sort().join(" ");
}

function toNum(v) {
  const n = Number(String(v ?? "").replace(/,/g, "").replace(/%/g, "").trim());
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

async function fetchCsvText() {
  let csvUrl = FALLBACK_CSV_URL;
  try {
    const pageRes = await fetch(SCORE_PAGE_URL);
    if (pageRes.ok) {
      const html = await pageRes.text();
      const match = html.match(
        /href=["']([^"']*epl_player_stats_24_25\.csv)["']/i
      );
      if (match?.[1]) {
        csvUrl = new URL(match[1], SCORE_PAGE_URL).toString();
      }
    }
  } catch {
    // use fallback URL
  }

  console.log(`Fetching CSV: ${csvUrl}`);
  const res = await fetch(csvUrl);
  if (!res.ok) {
    throw new Error(`Failed to fetch CSV (${res.status}) from ${csvUrl}`);
  }
  return await res.text();
}

async function main() {
  loadEnvLocal();
  const t0 = Date.now();

  const csvText = await fetchCsvText();
  const csvRows = parseCsv(csvText);
  console.log(`Loaded ${csvRows.length} rows from epl_player_stats_24_25.csv`);

  const playersPath = path.resolve(
    process.cwd(),
    "src/data/players_pl_2425.json"
  );
  const rolePath = path.resolve(
    process.cwd(),
    "src/data/role_metrics_pl_2425.json"
  );

  const rawPlayers = JSON.parse(fs.readFileSync(playersPath, "utf8"));
  const players = Array.isArray(rawPlayers) ? rawPlayers : rawPlayers.players;
  const roleMetrics = JSON.parse(fs.readFileSync(rolePath, "utf8"));

  const byNameClub = new Map();
  const byTokenClub = new Map();
  const byName = new Map();
  const byToken = new Map();
  const byClub = new Map();

  for (const row of csvRows) {
    const name = normText(row["Player Name"]);
    const tokens = tokenKey(row["Player Name"]);
    const club = canonClub(row["Club"]);
    const minutes = toNum(row["Minutes"]);
    const entry = { row, name, tokens, club, minutes };

    byNameClub.set(`${name}|${club}`, entry);
    byTokenClub.set(`${tokens}|${club}`, entry);
    if (!byName.has(name)) byName.set(name, []);
    byName.get(name).push(entry);
    if (!byToken.has(tokens)) byToken.set(tokens, []);
    byToken.get(tokens).push(entry);
    if (!byClub.has(club)) byClub.set(club, []);
    byClub.get(club).push(entry);
  }

  function pickClosestMinutes(candidates, targetMin) {
    if (!candidates || candidates.length === 0) return null;
    if (candidates.length === 1) return candidates[0];
    return [...candidates].sort(
      (a, b) =>
        Math.abs(a.minutes - targetMin) - Math.abs(b.minutes - targetMin)
    )[0];
  }

  let matchedTotal = 0;
  let matchedActive = 0;
  let totalActive = 0;
  const unmatchedActive = [];

  for (const p of players) {
    const id = String(p.id);
    const fullName = normText(p.name || p.web_name);
    const webName = normText(p.web_name || "");
    const fullTokens = tokenKey(p.name || p.web_name);
    const club = canonClub(p.team);
    const mins = Number(p.minutes ?? 0);
    if (mins >= 270) totalActive++;

    let hit =
      byNameClub.get(`${fullName}|${club}`) ||
      byTokenClub.get(`${fullTokens}|${club}`) ||
      pickClosestMinutes(byName.get(fullName), mins) ||
      pickClosestMinutes(byToken.get(fullTokens), mins);

    if (!hit && club) {
      const clubRows = byClub.get(club) || [];
      const webParts = webName.split(" ").filter((w) => w.length >= 3);
      const lastWord = fullName.split(" ").pop() || "";

      const candidates = clubRows.filter((e) => {
        if (
          webName &&
          (e.name === webName ||
            e.name.endsWith(` ${webName}`) ||
            e.name.includes(webName))
        ) {
          return true;
        }
        if (lastWord.length >= 4 && e.name.split(" ").includes(lastWord)) {
          return true;
        }
        if (
          webParts.length > 0 &&
          webParts.every((w) => e.name.includes(w))
        ) {
          return true;
        }
        return false;
      });

      const best = pickClosestMinutes(candidates, mins);
      if (
        best &&
        (candidates.length === 1 || Math.abs(best.minutes - mins) <= 300)
      ) {
        hit = best;
      }
    }

    const existing = roleMetrics[id] || {
      saves: 0,
      goals_conceded: 0,
      xgc: 0,
      goals_prevented: 0,
      penalties_saved: 0,
      clean_sheets: Number(p.clean_sheets ?? 0),
      bps: 0,
      yellow_cards: 0,
      red_cards: 0,
      tackles: 0,
      recoveries: 0,
      cbi: 0,
      defensive_contribution: 0,
      per90: {},
      percentiles: {},
    };

    if (hit) {
      matchedTotal++;
      if (mins >= 270) matchedActive++;

      const r = hit.row;
      const tackles = Math.round(toNum(r["Tackles"]));
      const recoveries = Math.round(toNum(r["Possession Won"]));
      const clearances = Math.round(toNum(r["Clearances"]));
      const blocks = Math.round(toNum(r["Blocks"]));
      const interceptions = Math.round(toNum(r["Interceptions"]));
      const cbi = clearances + blocks + interceptions;

      const defcon =
        p.position === "GK"
          ? 0
          : p.position === "DEF"
            ? tackles + cbi
            : tackles + cbi + recoveries;

      existing.tackles = tackles;
      existing.recoveries = recoveries;
      existing.cbi = cbi;
      existing.defensive_contribution = defcon;

      if (
        p.position === "GK" &&
        (!existing.goals_prevented || existing.goals_prevented === 0)
      ) {
        const gp = toNum(r["Goals Prevented"]);
        if (gp !== 0) existing.goals_prevented = round2(gp);
      }
    } else {
      if (mins >= 270) {
        unmatchedActive.push(`${p.name} (${p.team}, ${mins}m)`);
      }
      existing.tackles = existing.tackles ?? 0;
      existing.recoveries = existing.recoveries ?? 0;
      existing.cbi = existing.cbi ?? 0;
      existing.defensive_contribution = existing.defensive_contribution ?? 0;
    }

    const factor = mins > 0 ? 90 / mins : 0;
    existing.per90 = {
      ...(existing.per90 || {}),
      saves_p90: round2((existing.saves ?? 0) * factor),
      goals_conceded_p90: round2((existing.goals_conceded ?? 0) * factor),
      xgc_p90: round2((existing.xgc ?? 0) * factor),
      goals_prevented_p90: round2((existing.goals_prevented ?? 0) * factor),
      clean_sheets_p90: round2((existing.clean_sheets ?? 0) * factor),
      bps_p90: round2((existing.bps ?? 0) * factor),
      tackles_p90: round2((existing.tackles ?? 0) * factor),
      recoveries_p90: round2((existing.recoveries ?? 0) * factor),
      cbi_p90: round2((existing.cbi ?? 0) * factor),
      defcon_p90: round2((existing.defensive_contribution ?? 0) * factor),
    };

    roleMetrics[id] = existing;
  }

  const METRIC_KEYS = [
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
    const pool = posPlayers.filter((p) => (p.minutes ?? 0) >= 270);
    const refPool = pool.length >= 10 ? pool : posPlayers;

    const sortedDist = {};
    for (const { key } of METRIC_KEYS) {
      sortedDist[key] = refPool
        .map((p) => Number(roleMetrics[String(p.id)]?.per90?.[key] ?? 0))
        .sort((a, b) => a - b);
    }

    for (const p of posPlayers) {
      const rm = roleMetrics[String(p.id)];
      if (!rm) continue;
      const pcts = {};
      for (const { key, invert } of METRIC_KEYS) {
        pcts[key] = computePercentile(
          Number(rm.per90?.[key] ?? 0),
          sortedDist[key],
          invert
        );
      }
      rm.percentiles = pcts;
    }
  }

  fs.writeFileSync(
    rolePath,
    JSON.stringify(roleMetrics, null, 2) + "\n",
    "utf8"
  );
  console.log(
    `Matched ${matchedTotal}/${players.length} total | Active (>=270m): ${matchedActive}/${totalActive} (${round1((matchedActive / Math.max(1, totalActive)) * 100)}%)`
  );
  if (unmatchedActive.length > 0) {
    console.log(
      `Unmatched active (${unmatchedActive.length}):`,
      unmatchedActive.slice(0, 15)
    );
  }

  const topDefs = players
    .filter((p) => p.position === "DEF" && (p.minutes ?? 0) >= 900)
    .map((p) => ({
      name: p.name,
      team: p.team,
      defcon_p90: roleMetrics[String(p.id)]?.per90?.defcon_p90 ?? 0,
      tackles: roleMetrics[String(p.id)]?.tackles ?? 0,
      cbi: roleMetrics[String(p.id)]?.cbi ?? 0,
    }))
    .sort((a, b) => b.defcon_p90 - a.defcon_p90)
    .slice(0, 5);
  console.log("Top 5 PL 24/25 DEF by defcon_p90 (>=900m):");
  console.table(topDefs);

  if (!process.env.DATABASE_URL) {
    console.log("⚠️ DATABASE_URL not set in .env.local — skipped Neon update.");
    return;
  }

  const sql = neon(process.env.DATABASE_URL);
  const ids = [];
  const payloads = [];
  for (const p of players) {
    ids.push(Number(p.id));
    payloads.push(JSON.stringify(roleMetrics[String(p.id)]));
  }

  await sql`
    UPDATE player_season_stats AS pss
    SET role_metrics = v.role_metrics::jsonb
    FROM UNNEST(${ids}::int[], ${payloads}::text[]) AS v(player_id, role_metrics)
    WHERE pss.season_id = '2425' AND pss.player_id = v.player_id
  `;

  await sql`
    UPDATE seasons
    SET has_defensive_stats = TRUE, updated_at = NOW()
    WHERE id = '2425'
  `;

  console.log(
    `✅ Updated Neon PL 24/25 (${ids.length} players, has_defensive_stats = TRUE) in ${Date.now() - t0}ms`
  );
}

main().catch((err) => {
  console.error("❌ Error:", err);
  process.exit(1);
});