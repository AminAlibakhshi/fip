import { NextResponse } from "next/server";

interface FplEntryResponse {
  id: number;
  player_first_name?: string;
  player_last_name?: string;
  name?: string;
  player_region_name?: string;
  summary_overall_points?: number;
  summary_overall_rank?: number | null;
  current_event?: number | null;
  last_deadline_bank?: number;
  last_deadline_value?: number;
}

interface FplPickRaw {
  element: number;
  position: number;
  multiplier: number;
  is_captain: boolean;
  is_vice_captain: boolean;
}

interface FplPicksResponse {
  active_chip: string | null;
  entry_history?: {
    event?: number;
    points?: number;
    bank?: number;
    value?: number;
    overall_rank?: number | null;
  };
  picks?: FplPickRaw[];
}

interface FplHistoryResponse {
  chips?: Array<{
    name?: string;
    event?: number;
    time?: string;
  }>;
}

const FPL_HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; FIP-FootballIntelligence/1.0)",
  Accept: "application/json",
};

export async function GET(
  _req: Request,
  context: { params: Promise<{ teamId: string }> }
) {
  const { teamId } = await context.params;
  const cleanId = teamId.trim();

  if (!/^\d{1,10}$/.test(cleanId)) {
    return NextResponse.json(
      { error: "Please enter a valid numeric FPL Team ID." },
      { status: 400 }
    );
  }

  try {
    const entryRes = await fetch(
      `https://fantasy.premierleague.com/api/entry/${cleanId}/`,
      { headers: FPL_HEADERS, cache: "no-store" }
    );

    if (entryRes.status === 404) {
      return NextResponse.json(
        { error: `FPL Team #${cleanId} was not found. Check your numeric Team ID.` },
        { status: 404 }
      );
    }

    if (!entryRes.ok) {
      return NextResponse.json(
        { error: "Official FPL API is temporarily unavailable. Try again shortly." },
        { status: 502 }
      );
    }

    const entry = (await entryRes.json()) as FplEntryResponse;
    const gw = entry.current_event ?? 1;

    const [initialPicksRes, historyRes] = await Promise.all([
      fetch(
        `https://fantasy.premierleague.com/api/entry/${cleanId}/event/${gw}/picks/`,
        { headers: FPL_HEADERS, cache: "no-store" }
      ),
      fetch(
        `https://fantasy.premierleague.com/api/entry/${cleanId}/history/`,
        { headers: FPL_HEADERS, cache: "no-store" }
      ).catch(() => null),
    ]);

    let picksRes = initialPicksRes;
    let resolvedGw = gw;
    if (!picksRes.ok && gw > 1) {
      resolvedGw = gw - 1;
      picksRes = await fetch(
        `https://fantasy.premierleague.com/api/entry/${cleanId}/event/${resolvedGw}/picks/`,
        { headers: FPL_HEADERS, cache: "no-store" }
      );
    }

    if (!picksRes.ok) {
      return NextResponse.json(
        { error: "Could not load this manager's latest Gameweek picks from FPL." },
        { status: 404 }
      );
    }

    const picksData = (await picksRes.json()) as FplPicksResponse;

    let chipsUsed: Array<{ name: string; event: number }> = [];
    if (historyRes && historyRes.ok) {
      try {
        const historyData = (await historyRes.json()) as FplHistoryResponse;
        chipsUsed = (historyData.chips ?? [])
          .filter(
            (c): c is { name: string; event: number } =>
              typeof c.name === "string" && typeof c.event === "number"
          )
          .map((c) => ({ name: c.name, event: c.event }));
      } catch {
        chipsUsed = [];
      }
    }

    const rawBank =
      picksData.entry_history?.bank ?? entry.last_deadline_bank ?? 0;
    const rawValue =
      picksData.entry_history?.value ?? entry.last_deadline_value ?? 1000;

    const managerName = [entry.player_first_name, entry.player_last_name]
      .filter(Boolean)
      .join(" ")
      .trim();

    return NextResponse.json({
      teamId: Number(cleanId),
      managerName: managerName || `Manager #${cleanId}`,
      teamName: entry.name || `FPL Squad #${cleanId}`,
      region: entry.player_region_name ?? null,
      overallPoints: entry.summary_overall_points ?? 0,
      overallRank:
        picksData.entry_history?.overall_rank ??
        entry.summary_overall_rank ??
        null,
      currentGw: resolvedGw,
      gwPoints: picksData.entry_history?.points ?? 0,
      bank: Math.round((rawBank / 10) * 10) / 10,
      squadValue: Math.round((rawValue / 10) * 10) / 10,
      activeChip: picksData.active_chip ?? null,
      chipsUsed,
      picks: (picksData.picks ?? []).map((p) => ({
        element: p.element,
        position: p.position,
        multiplier: p.multiplier,
        is_captain: p.is_captain,
        is_vice_captain: p.is_vice_captain,
      })),
    });
  } catch {
    return NextResponse.json(
      { error: "Network error while contacting the official FPL API." },
      { status: 502 }
    );
  }
}