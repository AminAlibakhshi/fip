"use client";

import { useState } from "react";
import Link from "next/link";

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
  per90: {
    goals_p90: number;
    assists_p90: number;
    xg_p90: number;
    xa_p90: number;
    xgi_p90: number;
  };
}

interface ScoutResponse {
  query: string;
  filter: {
    position: string | null;
    max_age: number | null;
    min_age: number | null;
    min_minutes: number;
    include_teams: string[];
    exclude_teams: string[];
    sort_by: string;
    limit: number;
    unsupported_metrics: string[];
  };
  totalMatches: number;
  players: ScoutPlayer[];
  analysis: string;
  error?: string;
}

const EXAMPLE_PROMPTS = [
  "Best U23 midfielders by xA per 90 with at least 900 minutes",
  "Top strikers under 26 by xG per 90 excluding Liverpool and Arsenal",
  "Most dangerous defenders by xGI per 90 (min 1200 mins)",
  "Liverpool players ranked by goals per 90",
];

export default function ScoutPage() {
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
        body: JSON.stringify({ query: trimmed }),
      });

      const data = (await res.json()) as ScoutResponse;
      if (!res.ok || data.error) {
        setError(data.error || "Something went wrong while running AI Scout.");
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

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 text-slate-100">
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
          AI Scout · Data First, AI Second
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-white">
          Natural-Language Player Scouting
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Describe the player profile you want in plain English (or Persian). FIP
          translates your brief into deterministic FDL filters on Premier League
          2024/25 data and explains only verified numbers.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="mb-6">
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. Find U23 midfielders with high xA per 90 and at least 900 minutes..."
            className="flex-1 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading || !query.trim()}
            className="rounded-xl bg-emerald-500 px-6 py-3 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Scouting..." : "Run AI Scout"}
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLE_PROMPTS.map((example) => (
            <button
              key={example}
              type="button"
              onClick={() => runScout(example)}
              disabled={loading}
              className="rounded-lg border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
            >
              {example}
            </button>
          ))}
        </div>
      </form>

      {error && (
        <div className="mb-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {result && (
        <div className="space-y-6">
          {/* Transparent FDL Filter Chips */}
          <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
              Deterministic FDL Filters Applied
            </div>
            <div className="flex flex-wrap gap-2 text-xs">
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
              <span className="rounded-md bg-emerald-500/15 px-2.5 py-1 text-emerald-300">
                Sorted by: <strong>{result.filter.sort_by}</strong>
              </span>
            </div>

            {result.filter.unsupported_metrics.length > 0 && (
              <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                Data note: <strong>{result.filter.unsupported_metrics.join(", ")}</strong>{" "}
                not available in the Premier League 2024/25 FPL dataset. Results
                are ranked using available underlying/output metrics instead.
              </div>
            )}
          </div>

          {/* Evidence-Backed AI Analysis */}
          <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/80 p-5">
            <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              AI Scout Briefing
            </div>
            <p className="text-sm leading-relaxed text-slate-200">
              {result.analysis}
            </p>
          </div>

          {/* Shortlist */}
          {result.players.length > 0 && (
            <div>
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Verified Shortlist ({result.players.length})
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {result.players.map((p, idx) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-5 transition hover:border-emerald-500/40"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-medium text-emerald-400">
                            #{idx + 1} · {p.position}
                          </div>
                          <Link
                            href={`/players/${p.id}`}
                            className="mt-0.5 block text-lg font-bold text-white hover:text-emerald-300"
                          >
                            {p.name}
                          </Link>
                          <div className="text-xs text-slate-400">
                            {p.team} · Age {p.age ?? "N/A"} · {p.minutes} mins
                          </div>
                        </div>
                        <Link
                          href={`/compare?a=${p.id}`}
                          className="rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500 hover:text-emerald-300"
                        >
                          Compare →
                        </Link>
                      </div>

                      <div className="mt-4 grid grid-cols-4 gap-2 text-center">
                        <div className="rounded-lg bg-slate-950/70 p-2">
                          <div className="text-[11px] text-slate-400">xGI/90</div>
                          <div className="text-sm font-bold text-emerald-300">
                            {p.per90.xgi_p90.toFixed(2)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950/70 p-2">
                          <div className="text-[11px] text-slate-400">xG/90</div>
                          <div className="text-sm font-bold text-white">
                            {p.per90.xg_p90.toFixed(2)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950/70 p-2">
                          <div className="text-[11px] text-slate-400">xA/90</div>
                          <div className="text-sm font-bold text-white">
                            {p.per90.xa_p90.toFixed(2)}
                          </div>
                        </div>
                        <div className="rounded-lg bg-slate-950/70 p-2">
                          <div className="text-[11px] text-slate-400">G / A</div>
                          <div className="text-sm font-bold text-white">
                            {p.goals} / {p.assists}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </main>
  );
}