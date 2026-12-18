"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  useWatchlist,
  type WatchlistItem,
  type WatchlistTag,
} from "@/components/WatchlistContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import { getClubAccent } from "@/components/clubTheme";
import { getSeasonData, SEASONS, type Player, type RoleMetric } from "@/lib/seasonData";

const TAGS: WatchlistTag[] = ["Target", "Monitor", "Backup", "Gem"];

const TAG_STYLES: Record<WatchlistTag, string> = {
  Target: "border-emerald-500/40 bg-emerald-500/15 text-emerald-300",
  Monitor: "border-sky-500/40 bg-sky-500/15 text-sky-300",
  Backup: "border-slate-500/40 bg-slate-500/15 text-slate-300",
  Gem: "border-amber-500/40 bg-amber-500/15 text-amber-200",
};

interface ResolvedWatchlistEntry {
  item: WatchlistItem;
  player: Player;
  role?: RoleMetric;
}

function getName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

export default function WatchlistPage() {
  const { items, updateNote, updateTag, removeItem, clearAll } = useWatchlist();
  const [tagFilter, setTagFilter] = useState<"ALL" | WatchlistTag>("ALL");
  const [posFilter, setPosFilter] = useState<"ALL" | "GK" | "DEF" | "MID" | "FWD">("ALL");
  const [selectedKeys, setSelectedKeys] = useState<string[]>([]);

  const resolved = useMemo<ResolvedWatchlistEntry[]>(() => {
    const out: ResolvedWatchlistEntry[] = [];
    for (const item of items) {
      const ds = getSeasonData(item.season);
      const player = ds.players.find((p) => p.id === item.id);
      if (!player) continue;
      out.push({
        item,
        player,
        role: ds.roleMetrics[String(player.id)],
      });
    }
    return out;
  }, [items]);

  const filtered = useMemo(
    () =>
      resolved.filter(({ item, player }) => {
        if (tagFilter !== "ALL" && item.tag !== tagFilter) return false;
        if (posFilter !== "ALL" && player.position !== posFilter) return false;
        return true;
      }),
    [resolved, tagFilter, posFilter]
  );

  const selectedEntries = useMemo(
    () => resolved.filter((r) => selectedKeys.includes(r.item.key)),
    [resolved, selectedKeys]
  );

  const compareMismatch =
    selectedEntries.length === 2 &&
    (selectedEntries[0].player.position === "GK") !==
      (selectedEntries[1].player.position === "GK");

  function toggleSelect(key: string) {
    setSelectedKeys((prev) => {
      if (prev.includes(key)) return prev.filter((k) => k !== key);
      if (prev.length >= 2) return [prev[1], key];
      return [...prev, key];
    });
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 text-slate-100 sm:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
            Personal Scouting Board · Saved Locally
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Scouting Watchlist ({resolved.length})
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Track transfer targets across PL 24/25 and 25/26, add personal
            scouting notes, and select any two players to compare head-to-head.
          </p>
        </div>

        {resolved.length > 0 && (
          <button
            type="button"
            onClick={() => {
              clearAll();
              setSelectedKeys([]);
            }}
            className="self-start cursor-pointer rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300 sm:self-auto"
          >
            Clear Watchlist
          </button>
        )}
      </div>

      {/* Quick Compare Bar (when 1 or 2 selected) */}
      {selectedEntries.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-sky-500/35 bg-sky-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-xs text-slate-200">
            {selectedEntries.length === 1 ? (
              <span>
                Selected{" "}
                <strong className="text-white">
                  {getName(selectedEntries[0].player)}
                </strong>{" "}
                — pick 1 more player to compare head-to-head.
              </span>
            ) : compareMismatch ? (
              <span className="text-rose-200">
                Goalkeepers cannot be compared directly with outfield players.
              </span>
            ) : (
              <span>
                Ready to compare{" "}
                <strong className="text-white">
                  {getName(selectedEntries[0].player)} (
                  {SEASONS[selectedEntries[0].item.season].shortLabel})
                </strong>{" "}
                vs{" "}
                <strong className="text-white">
                  {getName(selectedEntries[1].player)} (
                  {SEASONS[selectedEntries[1].item.season].shortLabel})
                </strong>
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedKeys([])}
              className="cursor-pointer rounded-lg border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white"
            >
              Reset
            </button>
            {selectedEntries.length === 2 && !compareMismatch && (
              <Link
                href={`/compare?a=${selectedEntries[0].player.id}&b=${selectedEntries[1].player.id}&sa=${selectedEntries[0].item.season}&sb=${selectedEntries[1].item.season}`}
                className="rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
              >
                Compare Selected →
              </Link>
            )}
          </div>
        </div>
      )}

      {/* Filter Bar */}
      {resolved.length > 0 && (
        <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-3.5 sm:flex-row sm:items-center sm:justify-between sm:p-4">
          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", ...TAGS] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTagFilter(t)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  tagFilter === t
                    ? "border-emerald-500/45 bg-emerald-500/20 text-emerald-300"
                    : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(["ALL", "GK", "DEF", "MID", "FWD"] as const).map((pos) => (
              <button
                key={pos}
                type="button"
                onClick={() => setPosFilter(pos)}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  posFilter === pos
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-white/[0.04] text-slate-300 hover:text-white"
                }`}
              >
                {pos}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Empty State */}
      {resolved.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 p-10 text-center sm:p-14">
          <h2 className="text-lg font-bold text-white">
            Your Watchlist is Empty
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-400">
            Click the bookmark icon on any player card in Explore or on a
            Player Profile to build your personal scouting shortlist.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link
              href="/"
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
            >
              Explore Players
            </Link>
            <Link
              href="/scout"
              className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40"
            >
              Open Smart Scout →
            </Link>
          </div>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-white/10 p-10 text-center text-sm text-slate-400">
          No saved players match this tag/position filter.
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map(({ item, player, role }) => {
            const accent = getClubAccent(player.team);
            const isSelected = selectedKeys.includes(item.key);
            const hasDef = SEASONS[item.season].hasDefensiveStats;

            return (
              <div
                key={item.key}
                className={`flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border bg-slate-900/70 p-4 transition sm:p-5 ${
                  isSelected
                    ? "border-sky-500/60 shadow-[0_0_16px_rgba(56,189,248,0.12)]"
                    : "border-white/[0.08] hover:border-white/20"
                }`}
              >
                <div>
                  {/* Top Row */}
                  <div className="flex min-w-0 items-start justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <PlayerAvatar
                        id={player.id}
                        name={getName(player)}
                        team={player.team}
                        size="sm"
                        seasonOverride={item.season}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${accent.badge}`}
                          >
                            {player.position}
                          </span>
                          <span className="rounded border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                            PL {SEASONS[item.season].shortLabel}
                          </span>
                        </div>
                        <Link
                          href={`/players/${player.id}`}
                          className="mt-0.5 block truncate text-base font-bold text-white hover:text-emerald-300"
                        >
                          {getName(player)}
                        </Link>
                        <div className="truncate text-xs text-slate-400">
                          {player.team} · Age {player.age ?? "N/A"} ·{" "}
                          {player.minutes.toLocaleString("en-US")}m
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleSelect(item.key)}
                        className={`cursor-pointer rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition ${
                          isSelected
                            ? "border-sky-500/50 bg-sky-500/20 text-sky-300"
                            : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-sky-500/40 hover:text-white"
                        }`}
                      >
                        {isSelected ? "✓ Selected" : "Select"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeItem(item.id, item.season);
                          setSelectedKeys((prev) =>
                            prev.filter((k) => k !== item.key)
                          );
                        }}
                        aria-label="Remove player from watchlist"
                        className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-xs text-slate-400 transition hover:border-rose-500/40 hover:text-rose-300"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M18 6 6 18" /><path d="m6 6 12 12" /></svg>
                      </button>
                    </div>
                  </div>

                  {/* Quick Stat Strip */}
                  <div className="mt-3.5 grid grid-cols-3 gap-2 rounded-xl border border-white/[0.05] bg-slate-950/70 p-2.5 text-center text-xs">
                    {player.position === "GK" && role ? (
                      <>
                        <div>
                          <div className="text-[10px] text-slate-400">Prevented</div>
                          <div className="font-bold text-emerald-300 tabular-nums">
                            {role.goals_prevented >= 0 ? "+" : ""}
                            {role.goals_prevented.toFixed(1)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Saves/90</div>
                          <div className="font-bold text-white tabular-nums">
                            {role.per90.saves_p90.toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">CS</div>
                          <div className="font-bold text-white tabular-nums">
                            {role.clean_sheets}
                          </div>
                        </div>
                      </>
                    ) : player.position === "DEF" && hasDef && role ? (
                      <>
                        <div>
                          <div className="text-[10px] text-slate-400">DefCon/90</div>
                          <div className="font-bold text-emerald-300 tabular-nums">
                            {(role.per90.defcon_p90 ?? 0).toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">Tkl/90</div>
                          <div className="font-bold text-white tabular-nums">
                            {(role.per90.tackles_p90 ?? 0).toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">CBI/90</div>
                          <div className="font-bold text-white tabular-nums">
                            {(role.per90.cbi_p90 ?? 0).toFixed(2)}
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <div className="text-[10px] text-slate-400">xGI/90</div>
                          <div className="font-bold text-emerald-300 tabular-nums">
                            {player.per90.xgi_p90.toFixed(2)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">G / A</div>
                          <div className="font-bold text-white tabular-nums">
                            {player.goals} / {player.assists}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-400">xG / xA</div>
                          <div className="font-bold text-white tabular-nums">
                            {player.xg.toFixed(1)} / {player.xa.toFixed(1)}
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Priority Tag Selector */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5">
                    {TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => updateTag(item.id, item.season, t)}
                        className={`cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-semibold transition ${
                          item.tag === t
                            ? TAG_STYLES[t]
                            : "border-white/10 bg-white/[0.02] text-slate-400 hover:text-white"
                        }`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>

                  {/* Personal Scouting Note */}
                  <div className="mt-2.5">
                    <input
                      type="text"
                      value={item.note}
                      onChange={(e) =>
                        updateNote(item.id, item.season, e.target.value)
                      }
                      placeholder="Add personal scouting note (e.g. Left-back target for summer)..."
                      className="w-full rounded-xl border border-white/10 bg-slate-950/80 px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="mt-3.5 flex items-center justify-between border-t border-white/[0.06] pt-3 text-xs">
                  <Link
                    href={`/players/${player.id}`}
                    className="font-medium text-slate-400 transition hover:text-white"
                  >
                    Full Profile
                  </Link>
                  <Link
                    href={`/compare?a=${player.id}&sa=${item.season}`}
                    className="font-semibold text-emerald-300 transition hover:text-emerald-200"
                  >
                    Compare →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}