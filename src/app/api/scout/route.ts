import { NextResponse } from "next/server";
import {
  getSeasonData,
  SEASONS,
  type Player,
  type RoleMetric,
  type SeasonId,
} from "@/lib/seasonData";

type Position = "GK" | "DEF" | "MID" | "FWD";
type SortMetric =
  | "xgi_p90"
  | "xg_p90"
  | "xa_p90"
  | "goals_p90"
  | "assists_p90"
  | "goals"
  | "assists"
  | "minutes"
  | "defcon_p90"
  | "tackles_p90"
  | "recoveries_p90"
  | "cbi_p90"
  | "goals_prevented"
  | "saves_p90"
  | "clean_sheets"
  | "xgc_p90";

interface ScoutFilter {
  season: SeasonId;
  position: Position | null;
  max_age: number | null;
  min_age: number | null;
  min_minutes: number;
  include_teams: string[];
  exclude_teams: string[];
  sort_by: SortMetric;
  sort_label: string;
  limit: number;
  unsupported_metrics: string[];
}

const SORT_LABELS: Record<SortMetric, string> = {
  xgi_p90: "xGI / 90",
  xg_p90: "xG / 90",
  xa_p90: "xA / 90",
  goals_p90: "Goals / 90",
  assists_p90: "Assists / 90",
  goals: "Total Goals",
  assists: "Total Assists",
  minutes: "Minutes Played",
  defcon_p90: "DefCon / 90",
  tackles_p90: "Tackles / 90",
  recoveries_p90: "Recoveries / 90",
  cbi_p90: "CBI / 90",
  goals_prevented: "Goals Prevented",
  saves_p90: "Saves / 90",
  clean_sheets: "Clean Sheets",
  xgc_p90: "Lowest xGC / 90",
};

const TEAM_ALIASES: Record<string, string[]> = {
  Arsenal: ["arsenal", "gunners", "آرسنال"],
  "Aston Villa": ["aston villa", "villa", "استون ویلا"],
  Bournemouth: ["bournemouth", "cherries", "بورنموث"],
  Brentford: ["brentford", "bees", "برنتفورد"],
  Brighton: ["brighton", "seagulls", "برایتون"],
  Burnley: ["burnley", "برنلی"],
  Chelsea: ["chelsea", "blues", "چلسی"],
  "Crystal Palace": ["crystal palace", "palace", "کریستال پالاس", "پالاس"],
  Everton: ["everton", "toffees", "اورتون"],
  Fulham: ["fulham", "فولام"],
  Ipswich: ["ipswich", "ایپسویچ"],
  Leeds: ["leeds", "لیدز"],
  Leicester: ["leicester", "لستر"],
  Liverpool: ["liverpool", "reds", "لیورپول"],
  "Man City": ["man city", "manchester city", "city", "من سیتی", "منچستر سیتی", "سیتی"],
  "Man Utd": ["man utd", "man united", "manchester united", "united", "منچستر یونایتد", "یونایتد"],
  Newcastle: ["newcastle", "magpies", "نیوکاسل"],
  "Nott'm Forest": ["nott'm forest", "nottingham forest", "forest", "ناتینگهام", "فارست"],
  Southampton: ["southampton", "saints", "ساوتهمپتون"],
  Spurs: ["spurs", "tottenham", "تاتنهام", "اسپرز"],
  Sunderland: ["sunderland", "ساندرلند"],
  "West Ham": ["west ham", "hammers", "وستهام", "وست هم"],
  Wolves: ["wolves", "wolverhampton", "ولوز", "ولورهمپتون"],
};

function normalizeDigits(input: string): string {
  return input
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 1776))
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 1632));
}

function getPlayerName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function getMetricValue(
  p: Player,
  role: RoleMetric | undefined,
  metric: SortMetric
): number {
  switch (metric) {
    case "xgi_p90":
      return p.per90?.xgi_p90 ?? 0;
    case "xg_p90":
      return p.per90?.xg_p90 ?? 0;
    case "xa_p90":
      return p.per90?.xa_p90 ?? 0;
    case "goals_p90":
      return p.per90?.goals_p90 ?? 0;
    case "assists_p90":
      return p.per90?.assists_p90 ?? 0;
    case "goals":
      return p.goals ?? 0;
    case "assists":
      return p.assists ?? 0;
    case "minutes":
      return p.minutes ?? 0;
    case "defcon_p90":
      return role?.per90?.defcon_p90 ?? 0;
    case "tackles_p90":
      return role?.per90?.tackles_p90 ?? 0;
    case "recoveries_p90":
      return role?.per90?.recoveries_p90 ?? 0;
    case "cbi_p90":
      return role?.per90?.cbi_p90 ?? 0;
    case "goals_prevented":
      return role?.goals_prevented ?? -99;
    case "saves_p90":
      return role?.per90?.saves_p90 ?? 0;
    case "clean_sheets":
      return role?.clean_sheets ?? p.clean_sheets ?? 0;
    case "xgc_p90":
      return role?.per90?.xgc_p90 ?? 99;
  }
}

function formatMetricVal(val: number, metric: SortMetric): string {
  if (metric === "goals" || metric === "assists" || metric === "minutes" || metric === "clean_sheets") {
    return Math.round(val).toLocaleString("en-US");
  }
  if (metric === "goals_prevented") {
    return `${val >= 0 ? "+" : ""}${val.toFixed(2)}`;
  }
  return val.toFixed(2);
}

function parseQueryLocally(rawQuery: string, defaultSeason: SeasonId): ScoutFilter {
  const normalized = normalizeDigits(rawQuery).toLowerCase();

  // 1. Season override from query text if explicitly mentioned
  let season: SeasonId = defaultSeason;
  if (/\b(24\/25|2024\/25|2024-25)\b/.test(normalized)) {
    season = "2425";
  } else if (/\b(25\/26|2025\/26|2025-26)\b/.test(normalized)) {
    season = "2526";
  }

  const seasonData = getSeasonData(season);
  const hasDef = SEASONS[season].hasDefensiveStats;
  const availableTeams = Array.from(new Set(seasonData.players.map((p) => p.team)));

  // 2. Position detection
  let position: Position | null = null;
  if (/\b(gk|goalkeeper|goalkeepers|keeper|keepers|shot[- ]?stopper)\b|دروازه‌بان|دروازه بان|گلر/.test(normalized)) {
    position = "GK";
  } else if (/\b(def|defender|defenders|cb|cbs|center[- ]?back|centre[- ]?back|full[- ]?back|wing[- ]?back|lb|rb)\b|مدافع|دفاع/.test(normalized)) {
    position = "DEF";
  } else if (/\b(mid|midfielder|midfielders|cm|cdm|dm|cam|winger|wingers|playmaker|playmakers)\b|هافبک|وینگر/.test(normalized)) {
    position = "MID";
  } else if (/\b(fwd|forward|forwards|striker|strikers|attacker|attackers|cf|number 9)\b|مهاجم|فوروارد/.test(normalized)) {
    position = "FWD";
  }

  // 3. Age detection
  let max_age: number | null = null;
  let min_age: number | null = null;

  const uAgeMatch = normalized.match(/\bu[- ]?(\d{2})\b/);
  const underAgeMatch = normalized.match(/(?:under|below|younger than|max age|<=|زیر|کمتر از)\s*(\d{2})\b/);
  const overAgeMatch = normalized.match(/(?:over|above|older than|min age|>=|بالای|بیشتر از)\s*(\d{2})\b/);

  if (uAgeMatch) max_age = Number(uAgeMatch[1]);
  else if (underAgeMatch) max_age = Number(underAgeMatch[1]);
  else if (/\b(young|wonderkid|prospect|prospects)\b|جوان/.test(normalized)) max_age = 23;

  if (overAgeMatch) min_age = Number(overAgeMatch[1]);
  else if (/\b(veteran|experienced)\b|باتجربه/.test(normalized)) min_age = 29;

  // 4. Minutes detection
  let min_minutes = 600;
  const minMatch =
    normalized.match(/(?:min(?:imum)?|at least|>=|over|حداقل|بیشتر از)\s*(\d{3,4})\s*(?:min|mins|minutes|m|دقیقه)/) ||
    normalized.match(/(\d{3,4})\+\s*(?:min|mins|minutes|m|دقیقه)/);
  if (minMatch) {
    min_minutes = Number(minMatch[1]);
  } else if (/\b(all minutes|any minutes|low minutes|no min)\b/.test(normalized)) {
    min_minutes = 90;
  }

  // 5. Limit detection
  let limit = 6;
  const limitMatch =
    normalized.match(/\b(?:top|best|first|show)\s+(\d{1,2})\b/) ||
    normalized.match(/(\d{1,2})\s*(?:تا|بازیکن)/);
  if (limitMatch) {
    const n = Number(limitMatch[1]);
    if (n >= 3 && n <= 12) limit = n;
  }

  // 6. Teams include / exclude
  const include_teams: string[] = [];
  const exclude_teams: string[] = [];

  const excludeSplit = normalized.split(/\b(?:excluding|exclude|except|without|not from|other than)\b|بجز|به جز|غیر از|بدون/);
  const includePart = excludeSplit[0] ?? normalized;
  const excludePart = excludeSplit.slice(1).join(" ");

  for (const team of availableTeams) {
    const aliases = TEAM_ALIASES[team] ?? [team.toLowerCase()];
    const matchIn = (text: string) =>
      aliases.some((alias) => {
        if (/^[a-z0-9' -]+$/.test(alias)) {
          const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          return new RegExp(`\\b${escaped}\\b`, "i").test(text);
        }
        return text.includes(alias);
      });

    if (excludePart && matchIn(excludePart)) {
      exclude_teams.push(team);
    } else if (matchIn(includePart)) {
      include_teams.push(team);
    }
  }

  // 7. Unsupported metrics check
  const unsupported_metrics: string[] = [];
  if (/\b(progressive pass|progressive carries|pass completion|passing accuracy|پاس پیشرونده)\b/.test(normalized)) {
    unsupported_metrics.push("progressive passes / passing accuracy");
  }
  if (/\b(dribble|dribbles|take[- ]?ons|دریبل)\b/.test(normalized)) {
    unsupported_metrics.push("dribbles / take-ons");
  }
  if (/\b(aerial|duels won|نبرد هوایی)\b/.test(normalized)) {
    unsupported_metrics.push("aerial duels");
  }
  if (/\b(market value|transfer fee|price|cheap|budget|salary|wage|قیمت|ارزش)\b/.test(normalized)) {
    unsupported_metrics.push("market value / wages");
  }
  if (/\b(pace|speed|sprint|سرعت)\b/.test(normalized)) {
    unsupported_metrics.push("sprint speed / pace");
  }

  // 8. Sort metric detection
  let sort_by: SortMetric =
    position === "GK"
      ? "goals_prevented"
      : position === "DEF" && hasDef
        ? "defcon_p90"
        : "xgi_p90";

  if (/\b(defcon|defensive contribution|defensive output|defensive)\b|مشارکت دفاعی|دفاعی/.test(normalized)) {
    if (hasDef) {
      sort_by = "defcon_p90";
    } else {
      sort_by = "xgc_p90";
      unsupported_metrics.push("DefCon/90 (available in PL 25/26)");
    }
  } else if (/\b(tackle|tackles|tackling)\b|تکل/.test(normalized)) {
    if (hasDef) {
      sort_by = "tackles_p90";
    } else {
      sort_by = "xgc_p90";
      unsupported_metrics.push("Tackles/90 (available in PL 25/26)");
    }
  } else if (/\b(recover|recoveries|ball recovery)\b|ریکاوری|توپ‌گیری|توپ گیری/.test(normalized)) {
    if (hasDef) {
      sort_by = "recoveries_p90";
    } else {
      sort_by = "xgc_p90";
      unsupported_metrics.push("Recoveries/90 (available in PL 25/26)");
    }
  } else if (/\b(cbi|clearance|clearances|block|blocks|interception|interceptions)\b|دفع توپ|قطع توپ/.test(normalized)) {
    if (hasDef) {
      sort_by = "cbi_p90";
    } else {
      sort_by = "xgc_p90";
      unsupported_metrics.push("CBI/90 (available in PL 25/26)");
    }
  } else if (/\b(goals prevented|prevented|shot[- ]?stopping)\b|مهار/.test(normalized)) {
    sort_by = "goals_prevented";
    if (!position) position = "GK";
  } else if (/\b(saves|save)\b|سیو/.test(normalized)) {
    sort_by = "saves_p90";
    if (!position) position = "GK";
  } else if (/\b(clean sheet|clean sheets)\b|کلین شیت/.test(normalized)) {
    sort_by = "clean_sheets";
  } else if (/\b(xgc|expected goals conceded)\b/.test(normalized)) {
    sort_by = "xgc_p90";
  } else if (/\b(xgi)\b/.test(normalized)) {
    sort_by = "xgi_p90";
  } else if (/\b(xa|creativ|playmak|chance creation)\b|خلاق|پاس کلیدی/.test(normalized)) {
    sort_by = "xa_p90";
  } else if (/\b(xg|expected goals)\b/.test(normalized)) {
    sort_by = "xg_p90";
  } else if (/\b(goals per 90|goals\/90|goal rate)\b|گل در 90/.test(normalized)) {
    sort_by = "goals_p90";
  } else if (/\b(assists per 90|assists\/90|assist rate)\b|پاس گل در 90/.test(normalized)) {
    sort_by = "assists_p90";
  } else if (/\b(most goals|top scorer|scorers|goals)\b|بیشترین گل|آقای گل/.test(normalized)) {
    sort_by = "goals";
  } else if (/\b(most assists|top assist|assists)\b|بیشترین پاس گل/.test(normalized)) {
    sort_by = "assists";
  } else if (/\b(most minutes|iron man|minutes played)\b|بیشترین دقیقه/.test(normalized)) {
    sort_by = "minutes";
  }

  return {
    season,
    position,
    max_age,
    min_age,
    min_minutes,
    include_teams,
    exclude_teams,
    sort_by,
    sort_label: SORT_LABELS[sort_by],
    limit,
    unsupported_metrics,
  };
}

function buildDeterministicBriefing(
  filter: ScoutFilter,
  players: Array<{
    player: Player;
    role?: RoleMetric;
    sortValue: number;
  }>
): string {
  const seasonLabel = SEASONS[filter.season].label;
  if (players.length === 0) {
    return `No players matched all of those filters in the Premier League ${seasonLabel} dataset. Try relaxing the age cap, team filter, or minimum minutes threshold.`;
  }

  const top = players[0];
  const topName = getPlayerName(top.player);
  const topVal = formatMetricVal(top.sortValue, filter.sort_by);

  const parts: string[] = [];
  parts.push(
    `${topName} (${top.player.team}, ${top.player.position}${top.player.age ? `, age ${top.player.age}` : ""}) leads this PL ${seasonLabel} shortlist with ${topVal} ${filter.sort_label} across ${top.player.minutes.toLocaleString("en-US")} minutes.`
  );

  if (players.length >= 2) {
    const second = players[1];
    const secondName = getPlayerName(second.player);
    const secondVal = formatMetricVal(second.sortValue, filter.sort_by);
    parts.push(
      `${secondName} (${second.player.team}) follows closely at ${secondVal} ${filter.sort_label} in ${second.player.minutes.toLocaleString("en-US")} minutes.`
    );
  }

  // Add role-specific context
  if (filter.sort_by === "goals_prevented" || filter.position === "GK") {
    const cs = top.role?.clean_sheets ?? top.player.clean_sheets ?? 0;
    const saves = top.role?.saves ?? 0;
    parts.push(
      `Behind the headline figure, ${topName} has recorded ${cs} clean sheets and ${saves} saves, giving a balanced view of both shot-stopping and defensive stability.`
    );
  } else if (
    ["defcon_p90", "tackles_p90", "recoveries_p90", "cbi_p90"].includes(
      filter.sort_by
    ) &&
    top.role
  ) {
    parts.push(
      `${topName} pairs ${(top.role.per90.tackles_p90 ?? 0).toFixed(2)} tackles/90 and ${(top.role.per90.recoveries_p90 ?? 0).toFixed(2)} recoveries/90 with ${(top.role.per90.cbi_p90 ?? 0).toFixed(2)} CBI/90, while contributing ${top.player.per90.xgi_p90.toFixed(2)} xGI/90 going forward.`
    );
  } else {
    const diff = top.player.goals - top.player.xg;
    const finishingNote =
      diff >= 1.5
        ? `outperforming xG by +${diff.toFixed(1)} goals`
        : diff <= -1.5
          ? `running ${diff.toFixed(1)} goals below xG (potential positive regression)`
          : `finishing closely in line with underlying xG (${top.player.xg.toFixed(1)} xG)`;
    parts.push(
      `Overall, ${topName} has delivered ${top.player.goals}G / ${top.player.assists}A (${top.player.per90.xgi_p90.toFixed(2)} xGI/90), ${finishingNote}.`
    );
  }

  if (filter.unsupported_metrics.length > 0) {
    parts.push(
      `Note: ${filter.unsupported_metrics.join(", ")} are not present in this dataset, so candidates are ranked using verified FDL metrics instead.`
    );
  }

  return parts.join(" ");
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    const requestedSeason: SeasonId =
      body?.season === "2425" || body?.season === "2526" ? body.season : "2526";

    if (!query) {
      return NextResponse.json(
        { error: "Please enter a scouting query." },
        { status: 400 }
      );
    }

    const filter = parseQueryLocally(query, requestedSeason);
    const { players, roleMetrics } = getSeasonData(filter.season);
    const isLowerBetter = filter.sort_by === "xgc_p90";

    const matched = players
      .filter((p) => {
        if (filter.position && p.position !== filter.position) return false;
        if (p.minutes < filter.min_minutes) return false;
        if (filter.max_age !== null && (p.age === null || p.age > filter.max_age)) {
          return false;
        }
        if (filter.min_age !== null && (p.age === null || p.age < filter.min_age)) {
          return false;
        }
        if (
          filter.include_teams.length > 0 &&
          !filter.include_teams.includes(p.team)
        ) {
          return false;
        }
        if (
          filter.exclude_teams.length > 0 &&
          filter.exclude_teams.includes(p.team)
        ) {
          return false;
        }
        return true;
      })
      .map((player) => {
        const role = roleMetrics[String(player.id)];
        const sortValue = getMetricValue(player, role, filter.sort_by);
        return { player, role, sortValue };
      })
      .sort((a, b) =>
        isLowerBetter ? a.sortValue - b.sortValue : b.sortValue - a.sortValue
      );

    const topMatches = matched.slice(0, filter.limit);
    const analysis = buildDeterministicBriefing(filter, topMatches);

    const shortlist = topMatches.map(({ player, role, sortValue }) => ({
      id: player.id,
      name: getPlayerName(player),
      team: player.team,
      position: player.position,
      age: player.age,
      minutes: player.minutes,
      goals: player.goals,
      assists: player.assists,
      xg: player.xg,
      xa: player.xa,
      xgi: player.xgi,
      per90: player.per90,
      sortValue,
      role: role
        ? {
            clean_sheets: role.clean_sheets,
            saves: role.saves,
            goals_prevented: role.goals_prevented,
            xgc_p90: role.per90.xgc_p90,
            saves_p90: role.per90.saves_p90,
            defcon_p90: role.per90.defcon_p90 ?? 0,
            tackles_p90: role.per90.tackles_p90 ?? 0,
            recoveries_p90: role.per90.recoveries_p90 ?? 0,
            cbi_p90: role.per90.cbi_p90 ?? 0,
          }
        : null,
    }));

    return NextResponse.json({
      query,
      season: filter.season,
      engine: "fdl-local",
      filter,
      totalMatches: matched.length,
      players: shortlist,
      analysis,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error in FDL Smart Scout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}