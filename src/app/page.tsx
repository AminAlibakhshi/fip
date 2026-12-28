"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSeason } from "@/components/SeasonContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import { WatchlistButton } from "@/components/WatchlistButton";
import { getClubAccent } from "@/components/clubTheme";
import type { Player } from "@/lib/seasonData";

type PlayerPos = "GK" | "DEF" | "MID" | "FWD";
type PositionFilter = "ALL" | PlayerPos;
type MaxPriceFilter = "ALL" | "6" | "8" | "10";
type SortKey =
  | "minutes"
  | "bps_p90"
  | "fpl_points"
  | "fpl_form"
  | "fpl_value"
  | "fpl_ownership"
  | "fpl_price_desc"
  | "fpl_price_asc"
  | "xgi_p90"
  | "xg_p90"
  | "xa_p90"
  | "goals"
  | "assists"
  | "defcon_p90"
  | "tackles_p90"
  | "recoveries_p90"
  | "cbi_p90"
  | "clean_sheets_p90"
  | "xgc_p90_asc"
  | "gc_p90_asc"
  | "goals_prevented"
  | "saves_p90";

const DEF_ONLY_SORTS: SortKey[] = [
  "defcon_p90",
  "tackles_p90",
  "recoveries_p90",
  "cbi_p90",
];

const FPL_ONLY_SORTS: SortKey[] = [
  "fpl_points",
  "fpl_form",
  "fpl_value",
  "fpl_ownership",
  "fpl_price_desc",
  "fpl_price_asc",
];

const POSITIONS: PositionFilter[] = ["ALL", "GK", "DEF", "MID", "FWD"];

const SORT_RULES: Record<
  SortKey,
  { allowed: PlayerPos[]; defaultPos: PositionFilter; note: string | null }
> = {
  minutes: {
    allowed: ["GK", "DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: null,
  },
  bps_p90: {
    allowed: ["GK", "DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: null,
  },
  fpl_points: {
    allowed: ["GK", "DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: null,
  },
  fpl_form: {
    allowed: ["GK", "DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: null,
  },
  fpl_value: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "FPL attacking value (Outfield only)",
  },
  fpl_ownership: {
    allowed: ["GK", "DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: null,
  },
  fpl_price_desc: {
    allowed: ["GK", "DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: null,
  },
  fpl_price_asc: {
    allowed: ["GK", "DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: null,
  },
  xgi_p90: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Outfield metric (GK locked)",
  },
  xg_p90: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Outfield metric (GK locked)",
  },
  xa_p90: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Outfield metric (GK locked)",
  },
  goals: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Outfield metric (GK locked)",
  },
  assists: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Outfield metric (GK locked)",
  },
  defcon_p90: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Defensive actions (Outfield only)",
  },
  tackles_p90: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Defensive actions (Outfield only)",
  },
  recoveries_p90: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "ALL",
    note: "Defensive actions (Outfield only)",
  },
  cbi_p90: {
    allowed: ["DEF", "MID", "FWD"],
    defaultPos: "DEF",
    note: "Defensive actions (Outfield only)",
  },
  clean_sheets_p90: {
    allowed: ["GK", "DEF"],
    defaultPos: "ALL",
    note: "Defensive metric (GK & DEF only)",
  },
  xgc_p90_asc: {
    allowed: ["GK", "DEF"],
    defaultPos: "DEF",
    note: "Defensive metric (GK & DEF only)",
  },
  gc_p90_asc: {
    allowed: ["GK", "DEF"],
    defaultPos: "DEF",
    note: "Defensive metric (GK & DEF only)",
  },
  goals_prevented: {
    allowed: ["GK"],
    defaultPos: "GK",
    note: "Goalkeeper metric (GK only)",
  },
  saves_p90: {
    allowed: ["GK"],
    defaultPos: "GK",
    note: "Goalkeeper metric (GK only)",
  },
};

function getName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function getStatusBadge(
  status: string,
  chance: number
): { label: string; cls: string } | null {
  if (status === "a") return null;
  if (status === "d") {
    return {
      label: chance < 100 ? `Doubt ${chance}%` : "Doubt",
      cls: "border-amber-500/35 bg-amber-500/15 text-amber-300",
    };
  }
  if (status === "s") {
    return {
      label: "Susp",
      cls: "border-rose-500/35 bg-rose-500/15 text-rose-300",
    };
  }
  return {
    label: status === "i" ? "Injured" : "Out",
    cls: "border-rose-500/35 bg-rose-500/15 text-rose-300",
  };
}

export default function HomePage() {
  const { season, seasonMeta, data, currentGw } = useSeason();
  const [search, setSearch] = useState("");
  const [club, setClub] = useState("ALL");
  const [position, setPosition] = useState<PositionFilter>("ALL");
  const [min600, setMin600] = useState(true);
  const [sortBy, setSortBy] = useState<SortKey>("minutes");
  const [visibleCount, setVisibleCount] = useState(24);

  // FPL Intelligence Filters (active on live seasons with fpl metrics)
  const [differentialsOnly, setDifferentialsOnly] = useState(false);
  const [availableOnly, setAvailableOnly] = useState(false);
  const [setPiecesOnly, setSetPiecesOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState<MaxPriceFilter>("ALL");

  const players = data.players;
  const isLoadingSeason = players.length === 0;
  const roleMap = data.roleMetrics;
  const hasFplData = useMemo(
    () => players.some((p) => Boolean(p.fpl)),
    [players]
  );

  const clubs = useMemo(
    () => Array.from(new Set(players.map((p) => p.team))).sort(),
    [players]
  );

  useEffect(() => {
    if (club !== "ALL" && !clubs.includes(club)) {
      setClub("ALL");
    }
  }, [club, clubs]);

  useEffect(() => {
    if (!seasonMeta.hasDefensiveStats && DEF_ONLY_SORTS.includes(sortBy)) {
      setSortBy("minutes");
    }
  }, [seasonMeta.hasDefensiveStats, sortBy]);

  useEffect(() => {
    if (!hasFplData && FPL_ONLY_SORTS.includes(sortBy)) {
      setSortBy("minutes");
    }
    if (!hasFplData) {
      setDifferentialsOnly(false);
      setAvailableOnly(false);
      setSetPiecesOnly(false);
      setMaxPrice("ALL");
    }
  }, [hasFplData, sortBy]);

  useEffect(() => {
    setVisibleCount(24);
  }, [season]);

  const rule = SORT_RULES[sortBy];

  function handlePositionChange(nextPos: PositionFilter) {
    setPosition(nextPos);
    setVisibleCount(24);
    if (nextPos !== "ALL" && !SORT_RULES[sortBy].allowed.includes(nextPos)) {
      setSortBy("minutes");
    }
  }

  function handleSortChange(nextSort: SortKey) {
    const nextRule = SORT_RULES[nextSort];
    setSortBy(nextSort);
    setVisibleCount(24);

    if (position === "ALL" && nextRule.allowed.length === 1) {
      setPosition(nextRule.allowed[0]);
    } else if (position !== "ALL" && !nextRule.allowed.includes(position)) {
      setPosition(nextRule.defaultPos);
    }
  }

  function resetAllFilters() {
    setSearch("");
    setClub("ALL");
    setPosition("ALL");
    setMin600(false);
    setSortBy("minutes");
    setDifferentialsOnly(false);
    setAvailableOnly(false);
    setSetPiecesOnly(false);
    setMaxPrice("ALL");
    setVisibleCount(24);
  }

  const showGkGroup = position === "ALL" || position === "GK";
  const showDefGroup =
    position === "ALL" || position === "GK" || position === "DEF";
  const showOutfieldGroup = position !== "GK";

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const maxPriceNum = maxPrice === "ALL" ? null : Number(maxPrice);

    return players
      .filter((p) => {
        if (!rule.allowed.includes(p.position)) return false;
        if (position !== "ALL" && p.position !== position) return false;
        if (club !== "ALL" && p.team !== club) return false;
        if (min600 && p.minutes < 600) return false;

        if (hasFplData && p.fpl) {
          if (differentialsOnly && p.fpl.ownership > 10) return false;
          if (availableOnly && p.fpl.status !== "a") return false;
          if (
            setPiecesOnly &&
            p.fpl.penalties_order !== 1 &&
            p.fpl.corners_order !== 1 &&
            p.fpl.freekicks_order !== 1
          ) {
            return false;
          }
          if (maxPriceNum !== null && p.fpl.price > maxPriceNum) return false;
        }

        if (
          q &&
          !getName(p).toLowerCase().includes(q) &&
          !(p.web_name ?? "").toLowerCase().includes(q) &&
          !p.team.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        const ra = roleMap[String(a.id)];
        const rb = roleMap[String(b.id)];
        switch (sortBy) {
          case "minutes":
            return b.minutes - a.minutes;
          case "bps_p90":
            return (rb?.per90.bps_p90 ?? 0) - (ra?.per90.bps_p90 ?? 0);
          case "fpl_points":
            return (b.fpl?.total_points ?? 0) - (a.fpl?.total_points ?? 0);
          case "fpl_form":
            return (b.fpl?.form ?? 0) - (a.fpl?.form ?? 0);
          case "fpl_value":
            return (b.fpl?.xgi_per_m ?? 0) - (a.fpl?.xgi_per_m ?? 0);
          case "fpl_ownership":
            return (b.fpl?.ownership ?? 0) - (a.fpl?.ownership ?? 0);
          case "fpl_price_desc":
            return (b.fpl?.price ?? 0) - (a.fpl?.price ?? 0);
          case "fpl_price_asc":
            return (a.fpl?.price ?? 99) - (b.fpl?.price ?? 99);
          case "xgi_p90":
            return b.per90.xgi_p90 - a.per90.xgi_p90;
          case "xg_p90":
            return b.per90.xg_p90 - a.per90.xg_p90;
          case "xa_p90":
            return b.per90.xa_p90 - a.per90.xa_p90;
          case "goals":
            return b.goals - a.goals;
          case "assists":
            return b.assists - a.assists;
          case "defcon_p90":
            return (rb?.per90.defcon_p90 ?? 0) - (ra?.per90.defcon_p90 ?? 0);
          case "tackles_p90":
            return (rb?.per90.tackles_p90 ?? 0) - (ra?.per90.tackles_p90 ?? 0);
          case "recoveries_p90":
            return (
              (rb?.per90.recoveries_p90 ?? 0) - (ra?.per90.recoveries_p90 ?? 0)
            );
          case "cbi_p90":
            return (rb?.per90.cbi_p90 ?? 0) - (ra?.per90.cbi_p90 ?? 0);
          case "clean_sheets_p90":
            return (
              (rb?.per90.clean_sheets_p90 ?? 0) -
              (ra?.per90.clean_sheets_p90 ?? 0)
            );
          case "xgc_p90_asc":
            return (ra?.per90.xgc_p90 ?? 99) - (rb?.per90.xgc_p90 ?? 99);
          case "gc_p90_asc":
            return (
              (ra?.per90.goals_conceded_p90 ?? 99) -
              (rb?.per90.goals_conceded_p90 ?? 99)
            );
          case "goals_prevented":
            return (rb?.goals_prevented ?? -99) - (ra?.goals_prevented ?? -99);
          case "saves_p90":
            return (rb?.per90.saves_p90 ?? 0) - (ra?.per90.saves_p90 ?? 0);
        }
      });
  }, [
    players,
    roleMap,
    search,
    club,
    position,
    min600,
    sortBy,
    rule.allowed,
    hasFplData,
    differentialsOnly,
    availableOnly,
    setPiecesOnly,
    maxPrice,
  ]);

  const shown = filtered.slice(0, visibleCount);

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* Hero Header */}
      <section className="mb-6 flex flex-col justify-between gap-4 sm:mb-8 md:flex-row md:items-end">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              Premier League {seasonMeta.label} · Player Database
            </p>
            {seasonMeta.isLive && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
                Live{currentGw ? ` · GW ${currentGw}` : ""}
              </span>
            )}
            {seasonMeta.hasDefensiveStats && (
              <span className="rounded-full border border-sky-500/30 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                + Tackles · Recoveries · CBI
              </span>
            )}
            {hasFplData && (
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-300">
                + FPL Intelligence
              </span>
            )}
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
            Scout Players by Real Output
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            Filter, rank, and inspect{" "}
            {isLoadingSeason
              ? "Premier League players"
              : `${players.length.toLocaleString("en-US")} Premier League players`}{" "}
            with role-aware metrics, positional percentiles, and radar
            comparisons.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex">
          <Link
            href="/compare"
            className="rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2.5 text-center text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-white/[0.08]"
          >
            Head-to-Head Compare
          </Link>
          <Link
            href="/scout"
            className="rounded-xl bg-emerald-500 px-3.5 py-2.5 text-center text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Smart Scout →
          </Link>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="mb-6 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 backdrop-blur sm:p-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-5">
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setVisibleCount(24);
              }}
              placeholder="Search player name or club..."
              className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-4 py-2.5 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={club}
              onChange={(e) => {
                setClub(e.target.value);
                setVisibleCount(24);
              }}
              className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">
                {isLoadingSeason ? "All Clubs" : `All Clubs (${clubs.length})`}
              </option>
              {clubs.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-4">
            <select
              value={sortBy}
              onChange={(e) => handleSortChange(e.target.value as SortKey)}
              className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-3.5 py-2.5 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              {position === "GK" && (
                <optgroup label="Goalkeeping (GK)">
                  <option value="saves_p90">Sort: Saves / 90 (GK)</option>
                  <option value="goals_prevented">Sort: Goals Prevented (GK)</option>
                </optgroup>
              )}
              <optgroup label="General">
                <option value="minutes">Sort: Minutes Played</option>
                <option value="bps_p90">Sort: Overall Impact (BPS / 90)</option>
              </optgroup>
              {hasFplData && (
                <optgroup label={`FPL Intelligence (${seasonMeta.label})`}>
                  <option value="fpl_points">Sort: FPL Total Points</option>
                  <option value="fpl_form">Sort: FPL Form (Recent)</option>
                  {showOutfieldGroup && (
                    <option value="fpl_value">Sort: FPL Value (xGI / £m)</option>
                  )}
                  <option value="fpl_ownership">Sort: Ownership %</option>
                  <option value="fpl_price_desc">Sort: Price (High → Low)</option>
                  <option value="fpl_price_asc">Sort: Budget Picks (Low → High)</option>
                </optgroup>
              )}
              {showOutfieldGroup && (
                <optgroup label="Attacking & Creative">
                  <option value="xgi_p90">Sort: xGI / 90</option>
                  <option value="xg_p90">Sort: xG / 90</option>
                  <option value="xa_p90">Sort: xA / 90</option>
                  <option value="goals">Sort: Goals</option>
                  <option value="assists">Sort: Assists</option>
                </optgroup>
              )}
              {seasonMeta.hasDefensiveStats && showOutfieldGroup && (
                <optgroup label={`Real Defensive Actions (${seasonMeta.label})`}>
                  <option value="defcon_p90">Sort: Defensive Contrib / 90</option>
                  <option value="tackles_p90">Sort: Tackles / 90</option>
                  <option value="recoveries_p90">Sort: Recoveries / 90</option>
                  <option value="cbi_p90">Sort: Clearances / Blocks / Int (CBI / 90)</option>
                </optgroup>
              )}
              {showDefGroup && (
                <optgroup label="Defensive (GK & DEF)">
                  <option value="clean_sheets_p90">Sort: Clean Sheets / 90</option>
                  <option value="xgc_p90_asc">Sort: Lowest xGC / 90 (Best Def)</option>
                  <option value="gc_p90_asc">Sort: Lowest Goals Conceded / 90</option>
                </optgroup>
              )}
              {showGkGroup && position !== "GK" && (
                <optgroup label="Goalkeeping (GK Only)">
                  <option value="goals_prevented">Sort: Goals Prevented (GK)</option>
                  <option value="saves_p90">Sort: Saves / 90 (GK)</option>
                </optgroup>
              )}
            </select>
          </div>
        </div>

        {/* Positions & Minutes Row */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {POSITIONS.map((pos) => {
              const active = position === pos;
              return (
                <button
                  key={pos}
                  type="button"
                  onClick={() => handlePositionChange(pos)}
                  className={`cursor-pointer rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white"
                  }`}
                >
                  {pos}
                </button>
              );
            })}

            {position === "ALL" && rule.note && (
              <span className="inline-flex items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] text-amber-200 sm:ml-1">
                <span>{rule.note}</span>
                <button
                  type="button"
                  onClick={() => {
                    setSortBy("minutes");
                    setVisibleCount(24);
                  }}
                  className="shrink-0 cursor-pointer font-bold text-amber-300 underline hover:text-white"
                >
                  Reset
                </button>
              </span>
            )}
          </div>

          <div className="flex w-full items-center justify-between gap-4 text-xs text-slate-400 sm:w-auto sm:justify-end">
            <label className="flex cursor-pointer select-none items-center gap-2 text-slate-300">
              <input
                type="checkbox"
                checked={min600}
                onChange={(e) => {
                  setMin600(e.target.checked);
                  setVisibleCount(24);
                }}
                className="h-3.5 w-3.5 accent-emerald-500"
              />
              600+ mins only
            </label>
            <span>
              {isLoadingSeason ? (
                <span className="text-slate-400">Loading players...</span>
              ) : (
                <>
                  Showing{" "}
                  <strong className="text-white">
                    {filtered.length.toLocaleString("en-US")}
                  </strong>{" "}
                  players
                </>
              )}
            </span>
          </div>
        </div>

        {/* FPL Quick Filter Row (Live 26/27 only) */}
        {hasFplData && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
            <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300">
              FPL Filters
            </span>

            <button
              type="button"
              onClick={() => {
                setDifferentialsOnly((v) => !v);
                setVisibleCount(24);
              }}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                differentialsOnly
                  ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                  : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white"
              }`}
            >
              Differentials (≤10%)
            </button>

            <button
              type="button"
              onClick={() => {
                setAvailableOnly((v) => !v);
                setVisibleCount(24);
              }}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                availableOnly
                  ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                  : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white"
              }`}
            >
              Available Only
            </button>

            <button
              type="button"
              onClick={() => {
                setSetPiecesOnly((v) => !v);
                setVisibleCount(24);
              }}
              className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                setPiecesOnly
                  ? "border-sky-400/50 bg-sky-500/20 text-sky-200"
                  : "border-white/[0.08] bg-white/[0.03] text-slate-300 hover:border-white/20 hover:text-white"
              }`}
            >
              Set-Piece Takers
            </button>

            <select
              value={maxPrice}
              onChange={(e) => {
                setMaxPrice(e.target.value as MaxPriceFilter);
                setVisibleCount(24);
              }}
              aria-label="Filter by maximum FPL price"
              className="rounded-lg border border-white/[0.08] bg-slate-950/90 px-2.5 py-1 text-xs font-semibold text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="ALL">Max Price: Any</option>
              <option value="6">Max Price: ≤ £6.0m</option>
              <option value="8">Max Price: ≤ £8.0m</option>
              <option value="10">Max Price: ≤ £10.0m</option>
            </select>

            {(differentialsOnly ||
              availableOnly ||
              setPiecesOnly ||
              maxPrice !== "ALL") && (
              <button
                type="button"
                onClick={() => {
                  setDifferentialsOnly(false);
                  setAvailableOnly(false);
                  setSetPiecesOnly(false);
                  setMaxPrice("ALL");
                  setVisibleCount(24);
                }}
                className="cursor-pointer text-[11px] font-semibold text-slate-400 underline hover:text-white"
              >
                Clear FPL
              </button>
            )}
          </div>
        )}
      </section>

      {/* Loading Skeleton, Empty State, or Player Grid */}
      {isLoadingSeason ? (
        <section
          aria-label="Loading players"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="animate-pulse rounded-2xl border border-white/[0.08] bg-slate-900/60 p-4"
            >
              <div className="flex items-center gap-3.5">
                <div className="h-12 w-12 shrink-0 rounded-full bg-white/[0.08]" />
                <div className="flex-1 space-y-2">
                  <div className="h-3 w-24 rounded bg-white/[0.08]" />
                  <div className="h-4 w-36 rounded bg-white/[0.1]" />
                  <div className="h-2.5 w-28 rounded bg-white/[0.06]" />
                </div>
              </div>
              <div className="mt-4 h-14 rounded-xl bg-slate-950/70" />
              <div className="mt-2.5 h-8 rounded-xl bg-white/[0.04]" />
            </div>
          ))}
        </section>
      ) : shown.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-white/10 bg-slate-900/40 px-6 py-12 text-center">
          <h2 className="text-base font-bold text-white">
            No players match your current filters
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            {min600
              ? 'Some players have fewer than 600 minutes played this season. Try turning off "600+ mins only" or resetting your filters.'
              : "Try adjusting your search term, club, position, or FPL filters."}
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            {min600 && (
              <button
                type="button"
                onClick={() => {
                  setMin600(false);
                  setVisibleCount(24);
                }}
                className="cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Include &lt;600m Players
              </button>
            )}
            <button
              type="button"
              onClick={resetAllFilters}
              className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-white/[0.08]"
            >
              Reset All Filters
            </button>
          </div>
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((player) => {
            const accent = getClubAccent(player.team);
            const role = roleMap[String(player.id)];
            const fpl = player.fpl;
            const statusBadge = fpl
              ? getStatusBadge(fpl.status, fpl.chance_of_playing)
              : null;

            return (
              <div
                key={`${season}-${player.id}`}
                className="group relative min-w-0 overflow-hidden rounded-2xl border border-white/[0.08] bg-slate-900/60 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40 hover:bg-slate-900/90"
              >
                <WatchlistButton
                  id={player.id}
                  season={season}
                  className="absolute right-3 top-3 z-10"
                />

                <Link href={`/players/${player.id}`} className="block p-4">
                  <div className="flex items-center gap-3.5">
                    <PlayerAvatar
                      id={player.id}
                      name={getName(player)}
                      team={player.team}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1 pr-8">
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${accent.badge}`}
                        >
                          {player.position}
                        </span>
                        <span className="truncate text-xs text-slate-400">
                          {player.team}
                        </span>
                        {statusBadge && (
                          <span
                            title={fpl?.news || statusBadge.label}
                            className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-bold ${statusBadge.cls}`}
                          >
                            {statusBadge.label}
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 truncate text-base font-bold text-white transition group-hover:text-emerald-300">
                        {getName(player)}
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Age {player.age ?? "N/A"} ·{" "}
                        {player.minutes.toLocaleString("en-US")} mins
                      </p>
                    </div>
                  </div>

                  {/* Position-Aware Card Stats */}
                  {player.position === "GK" && role ? (
                    <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.05] bg-slate-950/70 p-2.5 text-center">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Prevented
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-emerald-300">
                          {role.goals_prevented >= 0 ? "+" : ""}
                          {role.goals_prevented.toFixed(1)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          CS / GC
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-white">
                          {role.clean_sheets} / {role.goals_conceded}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Saves/90
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums text-slate-300">
                          {role.per90.saves_p90.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ) : player.position === "DEF" &&
                    role &&
                    seasonMeta.hasDefensiveStats ? (
                    <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.05] bg-slate-950/70 p-2.5 text-center">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          DefCon/90
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-emerald-300">
                          {(role.per90.defcon_p90 ?? 0).toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          Tkl / Rec
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-white">
                          {(role.per90.tackles_p90 ?? 0).toFixed(1)} /{" "}
                          {(role.per90.recoveries_p90 ?? 0).toFixed(1)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          CBI / 90
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums text-slate-300">
                          {(role.per90.cbi_p90 ?? 0).toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ) : player.position === "DEF" && role ? (
                    <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.05] bg-slate-950/70 p-2.5 text-center">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          xGC / 90
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-emerald-300">
                          {role.per90.xgc_p90.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          CS / 90
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-white">
                          {role.per90.clean_sheets_p90.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          xGI / 90
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums text-slate-300">
                          {player.per90.xgi_p90.toFixed(2)}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-white/[0.05] bg-slate-950/70 p-2.5 text-center">
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          xGI / 90
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-emerald-300">
                          {player.per90.xgi_p90.toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          G / A
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-bold tabular-nums text-white">
                          {player.goals} / {player.assists}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] uppercase tracking-wider text-slate-500">
                          {seasonMeta.hasDefensiveStats &&
                          player.position === "MID"
                            ? "Tkl / Rec"
                            : "xG / xA"}
                        </div>
                        <div className="mt-0.5 whitespace-nowrap text-sm font-semibold tabular-nums text-slate-300">
                          {seasonMeta.hasDefensiveStats &&
                          player.position === "MID" &&
                          role
                            ? `${(role.per90.tackles_p90 ?? 0).toFixed(1)} / ${(role.per90.recoveries_p90 ?? 0).toFixed(1)}`
                            : `${player.xg.toFixed(1)} / ${player.xa.toFixed(1)}`}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Compact FPL Intelligence Strip (Live 26/27) */}
                  {fpl && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-white/[0.06] bg-white/[0.02] px-2.5 py-1.5 text-[11px] tabular-nums">
                      <div className="flex flex-wrap items-center gap-2 text-slate-300">
                        <span className="font-bold text-amber-300">
                          £{fpl.price.toFixed(1)}m
                        </span>
                        <span className="text-slate-400">
                          {fpl.ownership.toFixed(1)}%
                        </span>
                        <span className="text-slate-400">
                          Form{" "}
                          <strong className="text-white">
                            {fpl.form.toFixed(1)}
                          </strong>
                        </span>
                        <span className="text-slate-400">
                          <strong className="text-emerald-300">
                            {fpl.total_points}
                          </strong>{" "}
                          pts
                        </span>
                      </div>

                      {(fpl.penalties_order === 1 ||
                        fpl.corners_order === 1 ||
                        fpl.freekicks_order === 1) && (
                        <div className="flex items-center gap-1">
                          {fpl.penalties_order === 1 && (
                            <span className="rounded bg-emerald-500/20 px-1 py-0.5 text-[9px] font-bold text-emerald-300">
                              PEN
                            </span>
                          )}
                          {fpl.corners_order === 1 && (
                            <span className="rounded bg-sky-500/20 px-1 py-0.5 text-[9px] font-bold text-sky-300">
                              CK
                            </span>
                          )}
                          {fpl.freekicks_order === 1 && (
                            <span className="rounded bg-amber-500/20 px-1 py-0.5 text-[9px] font-bold text-amber-300">
                              FK
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </Link>
              </div>
            );
          })}
        </section>
      )}

      {visibleCount < filtered.length && (
        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => setVisibleCount((c) => c + 24)}
            className="cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-6 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-white/[0.08]"
          >
            Load More ({(filtered.length - visibleCount).toLocaleString("en-US")}{" "}
            remaining)
          </button>
        </div>
      )}
    </main>
  );
}