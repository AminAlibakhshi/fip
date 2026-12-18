"use client";

import { useState } from "react";
import Link from "next/link";
import { useSeason } from "@/components/SeasonContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import { SEASONS, type SeasonId } from "@/lib/seasonData";

interface ScoutPlayer {
  id: number;
  name: string;
  team: string;
  position: string;
  age: number | null;
  minutes: number;
  goals: number;
  assists: number;
  xg: number;
  xa: number;
  xgi: number;
  sortValue: number;
  per90: {
    goals_p90: number;
    assists_p90: number;
    xg_p90: number;
    xa_p90: number;
    xgi_p90: number;
  };
  role: {
    clean_sheets: number;
    saves: number;
    goals_prevented: number;
    xgc_p90: number;
    saves_p90: number;
    defcon_p90: number;
    tackles_p90: number;
    recoveries_p90: number;
    cbi_p90: number;
  } | null;
}

interface ScoutResponse {
  query: string;
  season: SeasonId;
  engine: string;
  filter: {
    season: SeasonId;
    position: string | null;
    max_age: number | null;
    min_age: number | null;
    min_minutes: number;
    include_teams: string[];
    exclude_teams: string[];
    sort_by: string;
    sort_label: string;
    limit: number;
    unsupported_metrics: string[];
  };
  totalMatches: number;
  players: ScoutPlayer[];
  analysis: string;
  error?: string;
}

const EXAMPLE_PROMPTS: Record<SeasonId, string[]> = {
  "2526": [
    "Best U24 midfielders by DefCon per 90 (min 1000 mins)",
    "Top defenders by Tackles per 90 excluding Arsenal and Liverpool",
    "Best U23 attackers by xGI per 90 (min 900 mins)",
    "Top goalkeepers by Goals Prevented",
  ],
  "2425": [
    "Best U23 midfielders by xA per 90 with at least 900 minutes",
    "Top strikers under 26 by xG per 90 excluding Liverpool and Arsenal",
    "Most dangerous defenders by xGI per 90 (min 1200 mins)",
    "Top goalkeepers by Goals Prevented",
  ],
};

const DEFENSIVE_SORTS = new Set([
  "defcon_p90",
  "tackles_p90",
  "recoveries_p90",
  "cbi_p90",
]);

export default function ScoutPage() {
  const { season } = useSeason();
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ScoutResponse | null>(null);

  async function runScout(promptText: string) {
    const trimmed = promptText.trim();
    if (!trimmed) return;

    setQuery(trimmed);
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/scout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ query: trimmed, season }),
      });

      const data = (await res.json()) as ScoutResponse;
      if (!res.ok || data.error) {
        setError(data.error || "Something went wrong while running Smart Scout.");
        setResult(null);
      } else {
        setResult(data);
      }
    } catch {
      setError("Network error while contacting /api/scout.");
      setResult(null);
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    runScout(query);
  }

  const canQuickCompareTopTwo =
    result &&
    result.players.length >= 2 &&
    (result.players[0].position === "GK") ===
      (result.players[1].position === "GK");

  const isDefensiveView =
    result &&
    DEFENSIVE_SORTS.has(result.filter.sort_by) &&
    SEASONS[result.season].hasDefensiveStats;

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 text-slate-100 sm:py-8">
      <div className="mb-6 sm:mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          FDL Smart Scout · PL {SEASONS[season].label} · Deterministic &amp; Instant
        </div>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
          Natural-Language Player Scouting
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Describe the player profile you want in plain English or Persian. FIP
          converts your brief into deterministic FDL filters on verified Premier
          League {SEASONS[season].label} data — zero hallucinations, instant
          shortlists.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mb-6">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:gap-3">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Best U24 midfielders by DefCon per 90 excluding Arsenal..."
            className="min-w-0 flex-1 rounded-xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="cursor-pointer rounded-xl bg-emerald-500 px-6 py-3 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Scouting..." : "Run Scout"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS[season].map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => runScout(example)}
              disabled={loading}
              className="cursor-pointer rounded-lg border border-white/[0.08] bg-slate-900/60 px-3 py-1.5 text-left text-xs text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
            >
              {example}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {/* Transparent FDL Filter Chips */}
          <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Deterministic FDL Filters Applied
              </div>
              <span className="text-xs text-slate-400">
                {result.totalMatches} total matches in PL{" "}
                {SEASONS[result.season].shortLabel}
              </span>
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
              <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
                Season: <strong>PL {SEASONS[result.season].shortLabel}</strong>
              </span>
              <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
                Position: <strong>{result.filter.position ?? "ALL"}</strong>
              </span>
              <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
                Min Minutes: <strong>{result.filter.min_minutes}</strong>
              </span>
              {result.filter.min_age !== null && (
                <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
                  Min Age: <strong>{result.filter.min_age}</strong>
                </span>
              )}
              {result.filter.max_age !== null && (
                <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
                  Max Age: <strong>{result.filter.max_age}</strong>
                </span>
              )}
              {result.filter.include_teams.length > 0 && (
                <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
                  Teams: <strong>{result.filter.include_teams.join(", ")}</strong>
                </span>
              )}
              {result.filter.exclude_teams.length > 0 && (
                <span className="rounded-md bg-slate-800 px-2.5 py-1 text-slate-200">
                  Excluded:{" "}
                  <strong>{result.filter.exclude_teams.join(", ")}</strong>
                </span>
              )}
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 text-emerald-300">
                Ranked by: <strong>{result.filter.sort_label}</strong>
              </span>
            </div>

            {result.filter.unsupported_metrics.length > 0 && (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Data note:{" "}
                <strong>{result.filter.unsupported_metrics.join(", ")}</strong>{" "}
                not available in this season&apos;s dataset. Results are ranked
                using verified FDL metrics instead.
              </div>
            )}
          </div>

          {/* Evidence-Backed Briefing */}
          <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-5">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Scouting Briefing
            </div>
            <p className="text-sm leading-relaxed text-slate-200">
              {result.analysis}
            </p>
          </div>

          {/* Shortlist */}
          {result.players.length > 0 && (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                  Verified Shortlist (Top {result.players.length})
                </h2>
                {canQuickCompareTopTwo && (
                  <Link
                    href={`/compare?a=${result.players[0].id}&b=${result.players[1].id}&sa=${result.season}&sb=${result.season}`}
                    className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
                  >
                    Compare #1 vs #2 →
                  </Link>
                )}
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {result.players.map((p, idx) => {
                  const isGkCard = p.position === "GK" && p.role;

                  return (
                    <div
                      key={`${result.season}-${p.id}`}
                      className="flex min-w-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/70 p-4 transition hover:border-emerald-500/40 sm:p-5"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 flex-1 items-center gap-3">
                            <PlayerAvatar
                              id={p.id}
                              name={p.name}
                              team={p.team}
                              size="sm"
                              seasonOverride={result.season}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-emerald-400">
                                #{idx + 1} · {p.position}
                              </div>
                              <Link
                                href={`/players/${p.id}`}
                                className="mt-0.5 block truncate text-base font-bold text-white hover:text-emerald-300 sm:text-lg"
                              >
                                {p.name}
                              </Link>
                              <div className="truncate text-xs text-slate-400">
                                {p.team} · Age {p.age ?? "N/A"} ·{" "}
                                {p.minutes.toLocaleString()}m
                              </div>
                            </div>
                          </div>
                          <Link
                            href={`/compare?a=${p.id}&sa=${result.season}`}
                            className="shrink-0 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
                          >
                            Compare →
                          </Link>
                        </div>

                        <div className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                          {isGkCard && p.role ? (
                            <>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  Prevented
                                </div>
                                <div className="text-sm font-bold text-emerald-300">
                                  {p.role.goals_prevented >= 0 ? "+" : ""}
                                  {p.role.goals_prevented.toFixed(1)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  Clean Sheets
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.role.clean_sheets}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  Saves/90
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.role.saves_p90.toFixed(2)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  xGC/90
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.role.xgc_p90.toFixed(2)}
                                </div>
                              </div>
                            </>
                          ) : isDefensiveView && p.role ? (
                            <>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  DefCon/90
                                </div>
                                <div className="text-sm font-bold text-emerald-300">
                                  {p.role.defcon_p90.toFixed(2)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  Tkl/90
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.role.tackles_p90.toFixed(2)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  Rec/90
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.role.recoveries_p90.toFixed(2)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  CBI/90
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.role.cbi_p90.toFixed(2)}
                                </div>
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  xGI/90
                                </div>
                                <div className="text-sm font-bold text-emerald-300">
                                  {p.per90.xgi_p90.toFixed(2)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  xG/90
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.per90.xg_p90.toFixed(2)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  xA/90
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.per90.xa_p90.toFixed(2)}
                                </div>
                              </div>
                              <div className="rounded-lg bg-slate-950/70 p-2">
                                <div className="text-[11px] text-slate-400">
                                  G / A
                                </div>
                                <div className="text-sm font-bold text-white">
                                  {p.goals} / {p.assists}
                                </div>
                              </div>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}