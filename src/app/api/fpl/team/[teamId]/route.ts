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
    event_transfers_cost?: number;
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

interface FplLiveElement {
  id: number;
  stats?: {
    minutes?: number;
    total_points?: number;
    goals_scored?: number;
    assists?: number;
    clean_sheets?: number;
    bonus?: number;
    yellow_cards?: number;
    red_cards?: number;
    saves?: number;
  };
}

interface FplLiveResponse {
  elements?: FplLiveElement[];
}

interface FplFixtureRaw {
  started?: boolean | null;
  finished?: boolean | null;
}

interface LivePlayerStat {
  points: number;
  minutes: number;
  goals: number;
  assists: number;
  cleanSheet: number;
  bonus: number;
  yellowCards: number;
  redCards: number;
  saves: number;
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

    const [initialPicksRes, historyRes, initialLiveRes, initialFixturesRes] =
      await Promise.all([
        fetch(
          `https://fantasy.premierleague.com/api/entry/${cleanId}/event/${gw}/picks/`,
          { headers: FPL_HEADERS, cache: "no-store" }
        ),
        fetch(
          `https://fantasy.premierleague.com/api/entry/${cleanId}/history/`,
          { headers: FPL_HEADERS, cache: "no-store" }
        ).catch(() => null),
        fetch(
          `https://fantasy.premierleague.com/api/event/${gw}/live/`,
          { headers: FPL_HEADERS, cache: "no-store" }
        ).catch(() => null),
        fetch(
          `https://fantasy.premierleague.com/api/fixtures/?event=${gw}`,
          { headers: FPL_HEADERS, cache: "no-store" }
        ).catch(() => null),
      ]);

    let picksRes = initialPicksRes;
    let liveRes = initialLiveRes;
    let fixturesRes = initialFixturesRes;
    let resolvedGw = gw;

    if (!picksRes.ok && gw > 1) {
      resolvedGw = gw - 1;
      [picksRes, liveRes, fixturesRes] = await Promise.all([
        fetch(
          `https://fantasy.premierleague.com/api/entry/${cleanId}/event/${resolvedGw}/picks/`,
          { headers: FPL_HEADERS, cache: "no-store" }
        ),
        fetch(
          `https://fantasy.premierleague.com/api/event/${resolvedGw}/live/`,
          { headers: FPL_HEADERS, cache: "no-store" }
        ).catch(() => null),
        fetch(
          `https://fantasy.premierleague.com/api/fixtures/?event=${resolvedGw}`,
          { headers: FPL_HEADERS, cache: "no-store" }
        ).catch(() => null),
      ]);
    }

    if (!picksRes.ok) {
      return NextResponse.json(
        { error: "Could not load this manager's latest Gameweek picks from FPL." },
        { status: 404 }
      );
    }

    const picksData = (await picksRes.json()) as FplPicksResponse;
    const cleanPicks = (picksData.picks ?? []).map((p) => ({
      element: p.element,
      position: p.position,
      multiplier: p.multiplier,
      is_captain: p.is_captain,
      is_vice_captain: p.is_vice_captain,
    }));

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

    // Build lightweight Live GW Points payload (only for this manager's 15 players)
    let live: {
      gw: number;
      isLive: boolean;
      isFinished: boolean;
      fixturesFinished: number;
      fixturesTotal: number;
      grossPoints: number;
      transferCost: number;
      netPoints: number;
      benchPoints: number;
      playersPlayed: number;
      activeSquadSize: number;
      byElementId: Record<number, LivePlayerStat>;
    } | null = null;

    if (liveRes && liveRes.ok) {
      try {
        const liveData = (await liveRes.json()) as FplLiveResponse;
        const squadIds = new Set(cleanPicks.map((p) => p.element));
        const byElementId: Record<number, LivePlayerStat> = {};

        for (const el of liveData.elements ?? []) {
          if (!squadIds.has(el.id)) continue;
          const st = el.stats;
          byElementId[el.id] = {
            points: st?.total_points ?? 0,
            minutes: st?.minutes ?? 0,
            goals: st?.goals_scored ?? 0,
            assists: st?.assists ?? 0,
            cleanSheet: st?.clean_sheets ?? 0,
            bonus: st?.bonus ?? 0,
            yellowCards: st?.yellow_cards ?? 0,
            redCards: st?.red_cards ?? 0,
            saves: st?.saves ?? 0,
          };
        }

        let fixturesTotal = 0;
        let fixturesStarted = 0;
        let fixturesFinished = 0;
        if (fixturesRes && fixturesRes.ok) {
          try {
            const fxList = (await fixturesRes.json()) as FplFixtureRaw[];
            if (Array.isArray(fxList)) {
              fixturesTotal = fxList.length;
              fixturesStarted = fxList.filter((f) => Boolean(f.started)).length;
              fixturesFinished = fxList.filter((f) => Boolean(f.finished)).length;
            }
          } catch {
            // Keep defaults if fixture status fails
          }
        }

        const isLive =
          fixturesTotal > 0 &&
          fixturesStarted > 0 &&
          fixturesFinished < fixturesTotal;
        const isFinished =
          fixturesTotal > 0 && fixturesFinished === fixturesTotal;

        const transferCost = picksData.entry_history?.event_transfers_cost ?? 0;
        let grossPoints = 0;
        let benchPoints = 0;
        let playersPlayed = 0;
        let activeSquadSize = 0;

        for (const pick of cleanPicks) {
          const st = byElementId[pick.element];
          const pts = st?.points ?? 0;
          if (pick.multiplier > 0) {
            grossPoints += pts * pick.multiplier;
            activeSquadSize += 1;
            if ((st?.minutes ?? 0) > 0) {
              playersPlayed += 1;
            }
          }
          if (pick.position > 11) {
            benchPoints += pts;
          }
        }

        live = {
          gw: resolvedGw,
          isLive,
          isFinished,
          fixturesFinished,
          fixturesTotal,
          grossPoints,
          transferCost,
          netPoints: grossPoints - transferCost,
          benchPoints,
          playersPlayed,
          activeSquadSize: activeSquadSize || 11,
          byElementId,
        };
      } catch {
        live = null;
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
      picks: cleanPicks,
      live,
    });
  } catch {
    return NextResponse.json(
      { error: "Network error while contacting the official FPL API." },
      { status: 502 }
    );
  }
}