import { NextResponse } from "next/server";

const FPL_BOOTSTRAP_URL =
  "https://fantasy.premierleague.com/api/bootstrap-static/";

const POS_MAP: Record<number, "GK" | "DEF" | "MID" | "FWD"> = {
  1: "GK",
  2: "DEF",
  3: "MID",
  4: "FWD",
};

interface RawFplElement {
  id: number;
  web_name: string;
  first_name: string;
  second_name: string;
  team: number;
  element_type: number;
  now_cost: number;
  cost_change_event: number;
  cost_change_start: number;
  transfers_in_event: number;
  transfers_out_event: number;
  selected_by_percent: string;
  form: string;
  total_points: number;
  status: string;
  chance_of_playing_next_round: number | null;
  news: string;
  yellow_cards: number;
  penalties_order: number | null;
  corners_and_indirect_freekicks_order: number | null;
  direct_freekicks_order: number | null;
}

interface RawFplTeam {
  id: number;
  name: string;
  short_name: string;
}

interface RawChipPlay {
  chip_name: string;
  num_played: number;
}

interface RawFplEvent {
  id: number;
  name: string;
  is_current: boolean;
  is_previous: boolean;
  is_next: boolean;
  finished: boolean;
  average_entry_score: number;
  highest_score: number | null;
  most_selected: number | null;
  most_transferred_in: number | null;
  most_captained: number | null;
  top_element: number | null;
  top_element_info?: { id: number; points: number } | null;
  chip_plays?: RawChipPlay[];
}

interface RawBootstrap {
  elements: RawFplElement[];
  teams: RawFplTeam[];
  events: RawFplEvent[];
}

export interface MarketPlayerItem {
  id: number;
  name: string;
  fullName: string;
  team: string;
  teamShort: string;
  position: "GK" | "DEF" | "MID" | "FWD";
  price: number;
  costChangeEvent: number;
  costChangeStart: number;
  transfersInEvent: number;
  transfersOutEvent: number;
  netTransfersEvent: number;
  ownership: number;
  form: number;
  totalPoints: number;
  status: string;
  chanceOfPlaying: number | null;
  news: string;
  yellowCards: number;
}

export interface SetPieceTaker {
  id: number;
  name: string;
  position: "GK" | "DEF" | "MID" | "FWD";
  price: number;
  order: number;
}

export interface ClubSetPieces {
  teamId: number;
  teamName: string;
  teamShort: string;
  penalties: SetPieceTaker[];
  corners: SetPieceTaker[];
  freekicks: SetPieceTaker[];
}

export interface CommunityPulse {
  gw: number;
  averageScore: number;
  highestScore: number | null;
  mostCaptained: { id: number; name: string; teamShort: string } | null;
  mostSelected: { id: number; name: string; teamShort: string; ownership: number } | null;
  mostTransferredIn: { id: number; name: string; teamShort: string; transfersIn: number } | null;
  topPlayer: { id: number; name: string; teamShort: string; points: number } | null;
  chipPlays: {
    wildcard: number;
    freehit: number;
    bboost: number;
    tripleCaptain: number;
  };
}

export interface FplMarketResponse {
  updatedAt: string;
  currentGw: number;
  nextGw: number;
  suspensionRule: {
    warningCount: number;
    banThreshold: number;
    cutoffGw: number;
    active: boolean;
  };
  communityPulse: CommunityPulse | null;
  risersGw: MarketPlayerItem[];
  fallersGw: MarketPlayerItem[];
  risersSeason: MarketPlayerItem[];
  fallersSeason: MarketPlayerItem[];
  mostTransferredIn: MarketPlayerItem[];
  mostTransferredOut: MarketPlayerItem[];
  suspensionWatch: MarketPlayerItem[];
  injuryWatch: MarketPlayerItem[];
  setPiecesByClub: ClubSetPieces[];
}

let cachedPayload: FplMarketResponse | null = null;
let cachedAt = 0;
const CACHE_TTL_MS = 30 * 60 * 1000;

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "1";

  if (!forceRefresh && cachedPayload && Date.now() - cachedAt < CACHE_TTL_MS) {
    return NextResponse.json(cachedPayload, {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
      },
    });
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(FPL_BOOTSTRAP_URL, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; FIP-Analytics/1.0)",
        Accept: "application/json",
      },
      signal: controller.signal,
      cache: "no-store",
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      throw new Error(`FPL API returned ${res.status}`);
    }

    const data = (await res.json()) as RawBootstrap;

    const teamMap: Record<number, RawFplTeam> = {};
    for (const t of data.teams) {
      teamMap[t.id] = t;
    }

    const currentEvent =
      data.events.find((e) => e.is_current) ??
      data.events.find((e) => e.is_previous) ??
      data.events[0];
    const nextEvent =
      data.events.find((e) => e.is_next) ?? currentEvent;

    const currentGw = currentEvent?.id ?? 1;
    const nextGw = nextEvent?.id ?? currentGw;

    const items: MarketPlayerItem[] = data.elements.map((el) => {
      const t = teamMap[el.team];
      return {
        id: el.id,
        name: el.web_name,
        fullName: `${el.first_name} ${el.second_name}`,
        team: t?.name ?? "Unknown",
        teamShort: t?.short_name ?? "UNK",
        position: POS_MAP[el.element_type] ?? "MID",
        price: Math.round(el.now_cost) / 10,
        costChangeEvent: Math.round(el.cost_change_event) / 10,
        costChangeStart: Math.round(el.cost_change_start) / 10,
        transfersInEvent: el.transfers_in_event ?? 0,
        transfersOutEvent: el.transfers_out_event ?? 0,
        netTransfersEvent:
          (el.transfers_in_event ?? 0) - (el.transfers_out_event ?? 0),
        ownership: parseFloat(el.selected_by_percent || "0") || 0,
        form: parseFloat(el.form || "0") || 0,
        totalPoints: el.total_points ?? 0,
        status: el.status,
        chanceOfPlaying: el.chance_of_playing_next_round,
        news: el.news ?? "",
        yellowCards: el.yellow_cards ?? 0,
      };
    });

    const itemById: Record<number, MarketPlayerItem> = {};
    for (const item of items) {
      itemById[item.id] = item;
    }

    // 1. Price Risers & Fallers (GW + Season)
    const risersGw = items
      .filter((p) => p.costChangeEvent > 0)
      .sort(
        (a, b) =>
          b.costChangeEvent - a.costChangeEvent ||
          b.transfersInEvent - a.transfersInEvent
      )
      .slice(0, 10);

    const fallersGw = items
      .filter((p) => p.costChangeEvent < 0)
      .sort(
        (a, b) =>
          a.costChangeEvent - b.costChangeEvent ||
          b.transfersOutEvent - a.transfersOutEvent
      )
      .slice(0, 10);

    const risersSeason = items
      .filter((p) => p.costChangeStart > 0)
      .sort(
        (a, b) =>
          b.costChangeStart - a.costChangeStart || b.ownership - a.ownership
      )
      .slice(0, 10);

    const fallersSeason = items
      .filter((p) => p.costChangeStart < 0)
      .sort(
        (a, b) =>
          a.costChangeStart - b.costChangeStart ||
          b.transfersOutEvent - a.transfersOutEvent
      )
      .slice(0, 10);

    // 2. Transfer Momentum
    const mostTransferredIn = [...items]
      .sort((a, b) => b.transfersInEvent - a.transfersInEvent)
      .slice(0, 10);

    const mostTransferredOut = [...items]
      .sort((a, b) => b.transfersOutEvent - a.transfersOutEvent)
      .slice(0, 10);

    // 3. Yellow Card Suspension Watch (PL official rules: 5 YC by GW19, 10 YC by GW32)
    const isFirstWindow = nextGw <= 19;
    const isSecondWindow = nextGw >= 20 && nextGw <= 32;
    const warningCount = isFirstWindow ? 4 : isSecondWindow ? 9 : 14;
    const banThreshold = isFirstWindow ? 5 : isSecondWindow ? 10 : 15;
    const cutoffGw = isFirstWindow ? 19 : isSecondWindow ? 32 : 38;

    const suspensionWatch =
      isFirstWindow || isSecondWindow
        ? items
            .filter(
              (p) =>
                p.status !== "u" &&
                p.status !== "s" &&
                p.yellowCards === warningCount
            )
            .sort((a, b) => b.ownership - a.ownership || b.totalPoints - a.totalPoints)
            .slice(0, 14)
        : [];

    // 4. Key Injury / Doubtful / Suspended Watch
    const injuryWatch = items
      .filter(
        (p) =>
          (p.status === "d" || p.status === "i" || p.status === "s") &&
          p.news.trim().length > 0
      )
      .sort((a, b) => b.ownership - a.ownership || b.totalPoints - a.totalPoints)
      .slice(0, 14);

    // 5. Set-Piece Takers by Club
    const setPiecesByClub: ClubSetPieces[] = [...data.teams]
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((team) => {
        const clubEls = data.elements.filter(
          (el) => el.team === team.id && el.status !== "u"
        );

        const toTaker = (el: RawFplElement, order: number): SetPieceTaker => ({
          id: el.id,
          name: el.web_name,
          position: POS_MAP[el.element_type] ?? "MID",
          price: Math.round(el.now_cost) / 10,
          order,
        });

        const penalties = clubEls
          .filter((el) => el.penalties_order != null && el.penalties_order <= 2)
          .sort((a, b) => (a.penalties_order ?? 9) - (b.penalties_order ?? 9))
          .map((el) => toTaker(el, el.penalties_order ?? 1));

        const corners = clubEls
          .filter(
            (el) =>
              el.corners_and_indirect_freekicks_order != null &&
              el.corners_and_indirect_freekicks_order <= 2
          )
          .sort(
            (a, b) =>
              (a.corners_and_indirect_freekicks_order ?? 9) -
              (b.corners_and_indirect_freekicks_order ?? 9)
          )
          .map((el) =>
            toTaker(el, el.corners_and_indirect_freekicks_order ?? 1)
          );

        const freekicks = clubEls
          .filter(
            (el) =>
              el.direct_freekicks_order != null &&
              el.direct_freekicks_order <= 2
          )
          .sort(
            (a, b) =>
              (a.direct_freekicks_order ?? 9) - (b.direct_freekicks_order ?? 9)
          )
          .map((el) => toTaker(el, el.direct_freekicks_order ?? 1));

        return {
          teamId: team.id,
          teamName: team.name,
          teamShort: team.short_name,
          penalties,
          corners,
          freekicks,
        };
      });

    // 6. Community Pulse from latest event
    let communityPulse: CommunityPulse | null = null;
    if (currentEvent) {
      const cap = currentEvent.most_captained
        ? itemById[currentEvent.most_captained]
        : null;
      const sel = currentEvent.most_selected
        ? itemById[currentEvent.most_selected]
        : null;
      const trIn = currentEvent.most_transferred_in
        ? itemById[currentEvent.most_transferred_in]
        : null;
      const topId =
        currentEvent.top_element_info?.id ?? currentEvent.top_element;
      const topEl = topId ? itemById[topId] : null;

      const chipMap: Record<string, number> = {};
      for (const c of currentEvent.chip_plays ?? []) {
        chipMap[c.chip_name] = c.num_played;
      }

      communityPulse = {
        gw: currentEvent.id,
        averageScore: currentEvent.average_entry_score ?? 0,
        highestScore: currentEvent.highest_score ?? null,
        mostCaptained: cap
          ? { id: cap.id, name: cap.name, teamShort: cap.teamShort }
          : null,
        mostSelected: sel
          ? {
              id: sel.id,
              name: sel.name,
              teamShort: sel.teamShort,
              ownership: sel.ownership,
            }
          : null,
        mostTransferredIn: trIn
          ? {
              id: trIn.id,
              name: trIn.name,
              teamShort: trIn.teamShort,
              transfersIn: trIn.transfersInEvent,
            }
          : null,
        topPlayer: topEl
          ? {
              id: topEl.id,
              name: topEl.name,
              teamShort: topEl.teamShort,
              points: currentEvent.top_element_info?.points ?? 0,
            }
          : null,
        chipPlays: {
          wildcard: chipMap["wildcard"] ?? 0,
          freehit: chipMap["freehit"] ?? 0,
          bboost: chipMap["bboost"] ?? 0,
          tripleCaptain: chipMap["3xc"] ?? 0,
        },
      };
    }

    const payload: FplMarketResponse = {
      updatedAt: new Date().toISOString(),
      currentGw,
      nextGw,
      suspensionRule: {
        warningCount,
        banThreshold,
        cutoffGw,
        active: isFirstWindow || isSecondWindow,
      },
      communityPulse,
      risersGw,
      fallersGw,
      risersSeason,
      fallersSeason,
      mostTransferredIn,
      mostTransferredOut,
      suspensionWatch,
      injuryWatch,
      setPiecesByClub,
    };

    cachedPayload = payload;
    cachedAt = Date.now();

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
      },
    });
  } catch (err) {
    console.error("Failed to fetch FPL market pulse:", err);
    return NextResponse.json(
      { error: "Unable to load live FPL market data" },
      { status: 502 }
    );
  }
}