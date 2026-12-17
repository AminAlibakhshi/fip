import { NextResponse } from "next/server";
import rawPlayers from "@/data/players_pl_2425.json";

type Position = "GK" | "DEF" | "MID" | "FWD";
type SortMetric =
  | "xgi_p90"
  | "xg_p90"
  | "xa_p90"
  | "goals_p90"
  | "assists_p90"
  | "goals"
  | "assists"
  | "minutes";

interface PlayerRecord {
  id: number;
  name?: string;
  web_name?: string;
  team: string;
  position: Position;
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
  percentiles?: Record<string, number | null> | null;
}

interface ScoutFilter {
  position: Position | null;
  max_age: number | null;
  min_age: number | null;
  min_minutes: number;
  include_teams: string[];
  exclude_teams: string[];
  sort_by: SortMetric;
  limit: number;
  unsupported_metrics: string[];
}

const PLAYERS: PlayerRecord[] = Array.isArray(rawPlayers)
  ? (rawPlayers as PlayerRecord[])
  : ((rawPlayers as { players?: PlayerRecord[] }).players ?? []);

const AVAILABLE_TEAMS = Array.from(new Set(PLAYERS.map((p) => p.team))).sort();

const VALID_SORTS: SortMetric[] = [
  "xgi_p90",
  "xg_p90",
  "xa_p90",
  "goals_p90",
  "assists_p90",
  "goals",
  "assists",
  "minutes",
];

function getPlayerName(p: PlayerRecord): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function getMetricValue(p: PlayerRecord, metric: SortMetric): number {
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
  }
}

function extractJsonObject(raw: string): string {
  const cleaned = raw
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new Error("Model did not return a valid JSON filter object.");
  }
  return cleaned.slice(start, end + 1);
}

async function callDeepSeek(
  apiKey: string,
  prompt: string,
  jsonMode: boolean
): Promise<string> {
  const res = await fetch("https://api.deepseek.com/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      temperature: jsonMode ? 0.1 : 0.3,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [
        {
          role: "system",
          content: jsonMode
            ? "You are a strict JSON parser. Output ONLY a raw JSON object with no markdown or extra text."
            : "You are a concise, data-driven football scout. Never invent statistics.",
        },
        { role: "user", content: prompt },
      ],
    }),
  });

  if (!res.ok) {
    if (res.status === 402) {
      throw new Error(
        "DeepSeek API returned 402 (Insufficient Balance). Your API key works, but the account needs credit."
      );
    }
    const errText = await res.text();
    throw new Error(`DeepSeek API error (${res.status}): ${errText.slice(0, 220)}`);
  }

  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text || typeof text !== "string") {
    throw new Error("Empty response from DeepSeek.");
  }
  return text;
}

export async function POST(req: Request) {
  try {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        {
          error:
            "DEEPSEEK_API_KEY is missing. Add it to .env.local in the project root and restart npm run dev.",
        },
        { status: 500 }
      );
    }

    const body = await req.json();
    const query = typeof body?.query === "string" ? body.query.trim() : "";
    if (!query) {
      return NextResponse.json(
        { error: "Please enter a scouting query." },
        { status: 400 }
      );
    }

    // Pass 1: Translate natural language (English or Persian) into a strict FDL JSON filter
    const filterPrompt = `Convert the user's football scouting request (Premier League 2024/25) into a strict JSON object with these exact keys:
- "position": one of "GK", "DEF", "MID", "FWD", or null if not specified
- "max_age": integer or null (e.g. "U23" or "under 23" -> 23)
- "min_age": integer or null
- "min_minutes": integer (default 600 if not specified)
- "include_teams": array of exact team names from this list: ${JSON.stringify(AVAILABLE_TEAMS)} (empty array if none)
- "exclude_teams": array of exact team names from the list above (empty array if none)
- "sort_by": one of "xgi_p90", "xg_p90", "xa_p90", "goals_p90", "assists_p90", "goals", "assists", "minutes" (default "xgi_p90")
- "limit": integer between 3 and 10 (default 5)
- "unsupported_metrics": array of strings naming any football stats the user asked for that are NOT available in this dataset (available stats are ONLY: goals, assists, xG, xA, xGI, per-90 rates, minutes, starts, age, clean sheets, team, position). If user asks for tackles, interceptions, progressive passes, dribbles, or market value, list them here. Otherwise [].

User request: "${query}"
Return ONLY valid JSON.`;

    const rawFilterText = await callDeepSeek(apiKey, filterPrompt, true);
    const parsed = JSON.parse(extractJsonObject(rawFilterText)) as Partial<ScoutFilter>;

    const filter: ScoutFilter = {
      position:
        parsed.position && ["GK", "DEF", "MID", "FWD"].includes(parsed.position)
          ? parsed.position
          : null,
      max_age: typeof parsed.max_age === "number" ? parsed.max_age : null,
      min_age: typeof parsed.min_age === "number" ? parsed.min_age : null,
      min_minutes:
        typeof parsed.min_minutes === "number" && parsed.min_minutes >= 0
          ? parsed.min_minutes
          : 600,
      include_teams: Array.isArray(parsed.include_teams)
        ? parsed.include_teams.filter((t) => AVAILABLE_TEAMS.includes(t))
        : [],
      exclude_teams: Array.isArray(parsed.exclude_teams)
        ? parsed.exclude_teams.filter((t) => AVAILABLE_TEAMS.includes(t))
        : [],
      sort_by:
        parsed.sort_by && VALID_SORTS.includes(parsed.sort_by)
          ? parsed.sort_by
          : "xgi_p90",
      limit:
        typeof parsed.limit === "number"
          ? Math.min(10, Math.max(3, Math.round(parsed.limit)))
          : 5,
      unsupported_metrics: Array.isArray(parsed.unsupported_metrics)
        ? parsed.unsupported_metrics.map(String)
        : [],
    };

    // Deterministic FDL filtering & ranking
    const matched = PLAYERS.filter((p) => {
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
        !filter.exclude_teams.includes(p.team)
      ) {
        return false;
      }
      return true;
    })
      .sort((a, b) => getMetricValue(b, filter.sort_by) - getMetricValue(a, filter.sort_by))
      .slice(0, filter.limit);

    const shortlist = matched.map((p) => ({
      id: p.id,
      name: getPlayerName(p),
      team: p.team,
      position: p.position,
      age: p.age,
      minutes: p.minutes,
      goals: p.goals,
      assists: p.assists,
      xg: p.xg,
      xa: p.xa,
      xgi: p.xgi,
      per90: p.per90,
    }));

    // Pass 2: Evidence-backed scouting summary grounded strictly in matched players
    let analysis =
      "No players matched all of those criteria in the Premier League 2024/25 dataset. Try relaxing the age, team, or minimum minutes threshold.";

    if (shortlist.length > 0) {
      const summaryPrompt = `You are a football scout writing a brief, evidence-backed summary for FIP (Premier League 2024/25).
User query: "${query}"
Applied filters: ${JSON.stringify(filter)}
Matched players (VERIFIED DATA — DO NOT INVENT ANY OTHER STATS OR FACTS):
${JSON.stringify(shortlist, null, 2)}

Write a crisp 3-4 sentence scouting summary in English:
- Highlight the top standout(s) with exact numbers from the data above.
- Note any meaningful trade-off (e.g., finishing vs xG, minutes sample size, or creative vs goal threat).
- If unsupported_metrics is non-empty, mention briefly that this ranking relies on attacking/underlying output because those metrics are not in the current dataset.
- Do not use markdown headers or bullet lists; write clean plain paragraphs.`;

      analysis = await callDeepSeek(apiKey, summaryPrompt, false);
    }

    return NextResponse.json({
      query,
      filter,
      totalMatches: shortlist.length,
      players: shortlist,
      analysis: analysis.trim(),
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Unexpected error in AI Scout.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}