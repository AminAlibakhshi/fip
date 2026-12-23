"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSeason } from "@/components/SeasonContext";
import InlineSeasonBar from "@/components/InlineSeasonBar";
import PlayerAvatar from "@/components/PlayerAvatar";
import { WatchlistButton } from "@/components/WatchlistButton";
import { SEASONS, type Player } from "@/lib/seasonData";
import {
  ARCHETYPES,
  findReplacements,
  getPlayerName,
  runArchetypeScout,
  type ArchetypeId,
} from "@/lib/smartScout";

type ScoutMode = "archetypes" | "replacement";

const AGE_OPTIONS: Array<{ label: string; value: number | null }> = [
  { label: "Any Age", value: null },
  { label: "U21", value: 21 },
  { label: "U23", value: 23 },
  { label: "U25", value: 25 },
  { label: "U28", value: 28 },
];

const MIN_OPTIONS = [600, 900, 1200, 1500];

export default function ScoutPage() {
  const { season, data: seasonData, loadedVersion } = useSeason();
  const hasDef = SEASONS[season].hasDefensiveStats;

  const [mode, setMode] = useState<ScoutMode>("archetypes");

  // Mode 1: Tactical Archetype state
  const [archetypeId, setArchetypeId] = useState<ArchetypeId>("box_to_box");
  const [maxAge, setMaxAge] = useState<number | null>(null);
  const [minMinutes, setMinMinutes] = useState<number>(900);
  const [excludeBigSix, setExcludeBigSix] = useState<boolean>(false);

  // Mode 2: Replacement Finder state
  const [targetQuery, setTargetQuery] = useState("");
  const [targetOpen, setTargetOpen] = useState(false);
  const [selectedTargetId, setSelectedTargetId] = useState<number | null>(null);
  const [youngerOnly, setYoungerOnly] = useState<boolean>(true);
  const [excludeSameClub, setExcludeSameClub] = useState<boolean>(true);
  const [repExcludeBigSix, setRepExcludeBigSix] = useState<boolean>(false);
  const [repMinMinutes, setRepMinMinutes] = useState<number>(900);

  const activeArchetype =
    ARCHETYPES.find((a) => a.id === archetypeId) ?? ARCHETYPES[0];

  const archetypeResults = useMemo(
    () =>
      runArchetypeScout({
        season,
        archetypeId,
        maxAge,
        minMinutes,
        excludeBigSix,
        limit: 8,
      }),
    [season, archetypeId, maxAge, minMinutes, excludeBigSix, loadedVersion]
  );

  const selectedTarget: Player | null = useMemo(() => {
    if (selectedTargetId === null) return null;
    return seasonData.players.find((p) => p.id === selectedTargetId) ?? null;
  }, [seasonData.players, selectedTargetId]);

  const targetSuggestions = useMemo(() => {
    const q = targetQuery.trim().toLowerCase();
    return seasonData.players
      .filter((p) => {
        if (p.minutes < 600) return false;
        if (!q) return true;
        return (
          getPlayerName(p).toLowerCase().includes(q) ||
          (p.web_name ?? "").toLowerCase().includes(q) ||
          p.team.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.minutes - a.minutes)
      .slice(0, 10);
  }, [seasonData.players, targetQuery]);

  const replacementResults = useMemo(() => {
    if (!selectedTarget) return [];
    return findReplacements({
      season,
      target: selectedTarget,
      youngerOnly,
      excludeSameClub,
      excludeBigSix: repExcludeBigSix,
      minMinutes: repMinMinutes,
      limit: 6,
    });
  }, [
    season,
    selectedTarget,
    youngerOnly,
    excludeSameClub,
    repExcludeBigSix,
    repMinMinutes,
    loadedVersion,
  ]);

  const quickTargets = useMemo(() => {
    const keywords = ["salah", "van dijk", "caicedo", "palmer"];
    const found: Player[] = [];
    for (const kw of keywords) {
      const match = seasonData.players.find(
        (p) => p.minutes >= 600 && getPlayerName(p).toLowerCase().includes(kw)
      );
      if (match) found.push(match);
    }
    return found;
  }, [seasonData.players]);

  const canCompareTopTwo =
    archetypeResults.length >= 2 &&
    (archetypeResults[0].player.position === "GK") ===
      (archetypeResults[1].player.position === "GK");

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 text-slate-100 sm:py-8">
      {/* Header */}
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-300">
            FDL Smart Scout · PL {SEASONS[season].label}
          </div>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Tactical Recruitment Studio
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-400">
            Algorithmic player discovery powered by FDL positional percentiles —
            scout by tactical role archetype or find data-matched replacements
            across all 5 Premier League seasons.
          </p>
          <InlineSeasonBar label="Scouting Season" />
        </div>

        {/* 2-Mode Switcher */}
        <div
          className="grid grid-cols-2 rounded-xl border border-white/[0.08] bg-slate-900/80 p-1 text-xs font-semibold sm:inline-flex"
          role="tablist"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "archetypes"}
            onClick={() => setMode("archetypes")}
            className={`cursor-pointer rounded-lg px-3.5 py-2 transition ${
              mode === "archetypes"
                ? "border border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
                : "border border-transparent text-slate-400 hover:text-white"
            }`}
          >
            Tactical Archetypes
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "replacement"}
            onClick={() => setMode("replacement")}
            className={`cursor-pointer rounded-lg px-3.5 py-2 transition ${
              mode === "replacement"
                ? "border border-sky-500/40 bg-sky-500/20 text-sky-300"
                : "border border-transparent text-slate-400 hover:text-white"
            }`}
          >
            Replacement Finder
          </button>
        </div>
      </div>

      {/* MODE 1: TACTICAL ARCHETYPES */}
      {mode === "archetypes" ? (
        <div className="space-y-6">
          {/* Archetype Grid */}
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {ARCHETYPES.map((arch) => {
              const active = arch.id === archetypeId;
              return (
                <button
                  key={arch.id}
                  type="button"
                  onClick={() => setArchetypeId(arch.id)}
                  className={`flex cursor-pointer flex-col justify-start rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? "border-emerald-500/50 bg-emerald-500/15 shadow-[0_0_18px_rgba(16,185,129,0.12)]"
                      : "border-white/[0.08] bg-slate-900/60 hover:border-white/20"
                  }`}
                >
                  <div className="flex w-full items-center justify-between gap-2">
                    <span
                      className={`text-sm font-bold ${
                        active ? "text-emerald-300" : "text-white"
                      }`}
                    >
                      {arch.title}
                    </span>
                    <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">
                      {arch.shortRole}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                    {arch.description}
                  </p>
                </button>
              );
            })}
          </div>

          {/* Filter Strip */}
          <div className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">
                  Max Age:
                </span>
                {AGE_OPTIONS.map((opt) => (
                  <button
                    key={opt.label}
                    type="button"
                    onClick={() => setMaxAge(opt.value)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      maxAge === opt.value
                        ? "border-emerald-500/45 bg-emerald-500/20 text-emerald-300"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold text-slate-400">
                  Min Mins:
                </span>
                {MIN_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMinMinutes(m)}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                      minMinutes === m
                        ? "border-emerald-500/45 bg-emerald-500/20 text-emerald-300"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                    }`}
                  >
                    {m}+
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setExcludeBigSix((v) => !v)}
                  className={`cursor-pointer rounded-lg border px-3 py-1 text-xs font-semibold transition ${
                    excludeBigSix
                      ? "border-amber-500/50 bg-amber-500/20 text-amber-200"
                      : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                  }`}
                >
                  {excludeBigSix ? "✓ Excluding Big 6" : "Exclude Big 6"}
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-2.5 text-xs text-slate-400">
              <span>
                <strong className="text-slate-200">FDL Formula:</strong>{" "}
                {activeArchetype.formulaNote(hasDef)}
              </span>
              {canCompareTopTwo && (
                <Link
                  href={`/compare?a=${archetypeResults[0].player.id}&b=${archetypeResults[1].player.id}&sa=${season}&sb=${season}`}
                  className="font-semibold text-sky-300 transition hover:text-sky-200"
                >
                  Compare #1 vs #2 →
                </Link>
              )}
            </div>
          </div>

          {/* Results */}
          {archetypeResults.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-white/10 p-10 text-center text-sm text-slate-400">
              No players match this archetype with your current age/minutes
              filters. Try relaxing Max Age or Min Minutes.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {archetypeResults.map((item, idx) => (
                <div
                  key={`${season}-${item.player.id}`}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/70 p-4 transition hover:border-emerald-500/40 sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <PlayerAvatar
                          id={item.player.id}
                          name={getPlayerName(item.player)}
                          team={item.player.team}
                          size="sm"
                          seasonOverride={season}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-bold text-emerald-400">
                              #{idx + 1} · {item.player.position}
                            </span>
                            {item.badge && (
                              <span className="rounded-md border border-amber-500/35 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-200">
                                {item.badge}
                              </span>
                            )}
                          </div>
                          <Link
                            href={`/players/${item.player.id}`}
                            className="mt-0.5 block truncate text-base font-bold text-white hover:text-emerald-300 sm:text-lg"
                          >
                            {getPlayerName(item.player)}
                          </Link>
                          <div className="truncate text-xs text-slate-400">
                            {item.player.team} · Age {item.player.age ?? "N/A"}{" "}
                            · {item.player.minutes.toLocaleString("en-US")}m
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col items-end gap-1.5">
                        <div className="flex items-center gap-1.5">
                          <WatchlistButton id={item.player.id} season={season} />
                          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-center">
                            <div className="text-[10px] font-semibold uppercase leading-none text-emerald-300/80">
                              Fit
                            </div>
                            <div className="text-base font-black leading-tight text-emerald-300 tabular-nums">
                              {item.fitScore}
                            </div>
                          </div>
                        </div>
                        <Link
                          href={`/compare?a=${item.player.id}&sa=${season}&sb=${season}`}
                          className="text-[11px] font-medium text-slate-400 transition hover:text-emerald-300"
                        >
                          Compare →
                        </Link>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                      {item.stats.map((st) => (
                        <div
                          key={st.label}
                          className="rounded-lg bg-slate-950/70 p-2"
                        >
                          <div className="text-[11px] text-slate-400">
                            {st.label}
                          </div>
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              st.highlight ? "text-emerald-300" : "text-white"
                            }`}
                          >
                            {st.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* MODE 2: REPLACEMENT FINDER */
        <div className="space-y-6">
          <div className="relative min-w-0 rounded-3xl border border-white/[0.08] bg-slate-900/60 p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-sky-400">
                  Target Player to Replace
                </div>
                <p className="mt-0.5 text-xs text-slate-400">
                  Pick any Premier League {SEASONS[season].label} player (600+
                  mins) to find the closest statistical replacements.
                </p>
              </div>
              {selectedTarget && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTargetId(null);
                    setTargetQuery("");
                  }}
                  className="cursor-pointer text-xs font-medium text-slate-400 transition hover:text-rose-300"
                >
                  Change Target
                </button>
              )}
            </div>

            {selectedTarget ? (
              <div className="flex min-w-0 items-center gap-3.5 rounded-2xl border border-sky-500/30 bg-slate-950/60 p-3.5 sm:gap-4">
                <PlayerAvatar
                  id={selectedTarget.id}
                  name={getPlayerName(selectedTarget)}
                  team={selectedTarget.team}
                  size="md"
                  seasonOverride={season}
                />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/players/${selectedTarget.id}`}
                    className="block truncate text-lg font-extrabold text-white hover:text-sky-300"
                  >
                    {getPlayerName(selectedTarget)}
                  </Link>
                  <div className="truncate text-xs text-slate-400">
                    {selectedTarget.team} · {selectedTarget.position} · Age{" "}
                    {selectedTarget.age ?? "N/A"} ·{" "}
                    {selectedTarget.minutes.toLocaleString("en-US")}m
                  </div>
                </div>
              </div>
            ) : (
              <div className="min-w-0">
                <input
                  type="text"
                  value={targetQuery}
                  onFocus={() => setTargetOpen(true)}
                  onBlur={() => setTimeout(() => setTargetOpen(false), 200)}
                  onChange={(e) => {
                    setTargetQuery(e.target.value);
                    setTargetOpen(true);
                  }}
                  placeholder={`Search PL ${SEASONS[season].shortLabel} player to replace (e.g. Salah, Van Dijk, Caicedo)...`}
                  className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
                />

                {quickTargets.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <span className="text-[11px] text-slate-400">
                      Quick pick:
                    </span>
                    {quickTargets.map((qt) => (
                      <button
                        key={qt.id}
                        type="button"
                        onClick={() => setSelectedTargetId(qt.id)}
                        className="cursor-pointer rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-xs font-medium text-slate-300 transition hover:border-sky-500/40 hover:text-white"
                      >
                        {qt.web_name ?? getPlayerName(qt)} ({qt.position})
                      </button>
                    ))}
                  </div>
                )}

                {targetOpen && (
                  <div className="absolute left-4 right-4 z-30 mt-2 max-h-72 overflow-x-hidden overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 shadow-2xl sm:left-5 sm:right-5">
                    {targetSuggestions.length === 0 ? (
                      <div className="p-3.5 text-xs text-slate-400">
                        No eligible players (600+ mins) found.
                      </div>
                    ) : (
                      targetSuggestions.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setSelectedTargetId(p.id);
                            setTargetQuery("");
                            setTargetOpen(false);
                          }}
                          className="flex w-full min-w-0 cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-left transition hover:bg-white/[0.06] sm:px-3.5"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <PlayerAvatar
                              id={p.id}
                              name={getPlayerName(p)}
                              team={p.team}
                              size="sm"
                              seasonOverride={season}
                            />
                            <div className="min-w-0 flex-1">
                              <div className="truncate text-sm font-semibold text-white">
                                {getPlayerName(p)}
                              </div>
                              <div className="truncate text-[11px] text-slate-400">
                                {p.team} · Age {p.age ?? "N/A"} ·{" "}
                                {p.minutes.toLocaleString("en-US")}m
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            {p.position}
                          </span>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Replacement Constraints */}
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3.5">
              <button
                type="button"
                onClick={() => setYoungerOnly((v) => !v)}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  youngerOnly
                    ? "border-sky-500/45 bg-sky-500/20 text-sky-300"
                    : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                }`}
              >
                {youngerOnly ? "✓ Younger Only" : "Younger Only"}
              </button>
              <button
                type="button"
                onClick={() => setExcludeSameClub((v) => !v)}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  excludeSameClub
                    ? "border-sky-500/45 bg-sky-500/20 text-sky-300"
                    : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                }`}
              >
                {excludeSameClub
                  ? "✓ Exclude Current Club"
                  : "Exclude Current Club"}
              </button>
              <button
                type="button"
                onClick={() => setRepExcludeBigSix((v) => !v)}
                className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                  repExcludeBigSix
                    ? "border-amber-500/50 bg-amber-500/20 text-amber-200"
                    : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                }`}
              >
                {repExcludeBigSix ? "✓ Excluding Big 6" : "Exclude Big 6"}
              </button>

              <div className="flex items-center gap-1.5 sm:ml-auto">
                <span className="text-xs text-slate-400">Min:</span>
                {[600, 900, 1200].map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setRepMinMinutes(m)}
                    className={`cursor-pointer rounded-lg border px-2 py-1 text-xs font-semibold transition ${
                      repMinMinutes === m
                        ? "border-sky-500/45 bg-sky-500/20 text-sky-300"
                        : "border-white/10 bg-white/[0.03] text-slate-300 hover:text-white"
                    }`}
                  >
                    {m}+
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Replacement Results */}
          {!selectedTarget ? (
            <div className="rounded-3xl border border-dashed border-white/10 p-10 text-center text-sm text-slate-400">
              Select a target player above to compute the closest statistical
              replacements in PL {SEASONS[season].label}.
            </div>
          ) : replacementResults.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-white/10 p-10 text-center text-sm text-slate-400">
              No replacement candidates matched all constraints. Try turning off
              &ldquo;Younger Only&rdquo; or lowering Min Minutes.
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {replacementResults.map((cand, idx) => (
                <div
                  key={`${season}-${cand.player.id}`}
                  className="flex min-w-0 flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/70 p-4 transition hover:border-sky-500/40 sm:p-5"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <PlayerAvatar
                          id={cand.player.id}
                          name={getPlayerName(cand.player)}
                          team={cand.player.team}
                          size="sm"
                          seasonOverride={season}
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-bold text-sky-400">
                            #{idx + 1} Replacement · {cand.player.position}
                          </div>
                          <Link
                            href={`/players/${cand.player.id}`}
                            className="mt-0.5 block truncate text-base font-bold text-white hover:text-sky-300 sm:text-lg"
                          >
                            {getPlayerName(cand.player)}
                          </Link>
                          <div className="truncate text-xs text-slate-400">
                            {cand.player.team} · Age {cand.player.age ?? "N/A"}{" "}
                            · {cand.player.minutes.toLocaleString("en-US")}m
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <WatchlistButton id={cand.player.id} season={season} />
                        <div className="rounded-xl border border-sky-500/40 bg-sky-500/15 px-2.5 py-1 text-center">
                          <div className="text-[10px] font-semibold uppercase leading-none text-sky-300/80">
                            Match
                          </div>
                          <div className="text-base font-black leading-tight text-sky-300 tabular-nums">
                            {cand.matchScore}%
                          </div>
                        </div>
                      </div>
                    </div>

                    {cand.highlights.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {cand.highlights.map((h) => (
                          <span
                            key={h}
                            className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300"
                          >
                            {h}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-3.5 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                      {cand.stats.map((st) => (
                        <div
                          key={st.label}
                          className="rounded-lg bg-slate-950/70 p-2"
                        >
                          <div className="text-[11px] text-slate-400">
                            {st.label}
                          </div>
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              st.highlight ? "text-sky-300" : "text-white"
                            }`}
                          >
                            {st.value}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="mt-4 flex justify-end border-t border-white/[0.06] pt-3">
                    <Link
                      href={`/compare?a=${selectedTarget.id}&b=${cand.player.id}&sa=${season}&sb=${season}`}
                      className="rounded-lg border border-sky-500/40 bg-sky-500/10 px-3 py-1.5 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
                    >
                      Compare with{" "}
                      {selectedTarget.web_name ?? getPlayerName(selectedTarget)}{" "}
                      →
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </main>
  );
}