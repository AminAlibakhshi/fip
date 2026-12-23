"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useSeason } from "@/components/SeasonContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import RadarChart, { type RadarAxis } from "@/components/RadarChart";
import { downloadCompareCardPng } from "@/lib/exportCardPng";
import {
  findMatchingPlayer,
  getSeasonData,
  isValidSeasonId,
  normalizeName,
  SEASONS,
  type Player,
  type RoleMetric,
  type SeasonId,
} from "@/lib/seasonData";

interface MetricRow {
  label: string;
  a: number;
  b: number;
  invert?: boolean;
  signed?: boolean;
  decimals?: number;
}

const SEASON_IDS: SeasonId[] = ["2223", "2324", "2425", "2526", "2627"];

function getName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function getOtherSeason(s: SeasonId): SeasonId {
  if (s === "2627") return "2526";
  if (s === "2526") return "2627";
  if (s === "2425") return "2526";
  if (s === "2324") return "2425";
  return "2324";
}

function PlayerPicker({
  label,
  seasonId,
  otherSeasonId,
  selected,
  otherPlayer,
  players,
  roleMap,
  hasDef,
  onSeasonChange,
  onSelect,
  accent,
}: {
  label: string;
  seasonId: SeasonId;
  otherSeasonId: SeasonId;
  selected: Player | null;
  otherPlayer: Player | null;
  players: Player[];
  roleMap: Record<string, RoleMetric>;
  hasDef: boolean;
  onSeasonChange: (next: SeasonId) => void;
  onSelect: (p: Player | null) => void;
  accent: "emerald" | "sky";
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [samePosOnly, setSamePosOnly] = useState(false);

  const isGkLocked = otherPlayer?.position === "GK";
  const isOutfieldLocked = !!otherPlayer && otherPlayer.position !== "GK";
  const sameSeasonAsOther = seasonId === otherSeasonId;

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();

    const pool = players.filter((p) => {
      if (otherPlayer && sameSeasonAsOther && p.id === otherPlayer.id) {
        return false;
      }
      if (isGkLocked && p.position !== "GK") return false;
      if (isOutfieldLocked && p.position === "GK") return false;
      if (
        isOutfieldLocked &&
        samePosOnly &&
        otherPlayer &&
        p.position !== otherPlayer.position
      ) {
        return false;
      }
      if (!q) return true;
      return (
        getName(p).toLowerCase().includes(q) ||
        (p.web_name ?? "").toLowerCase().includes(q) ||
        p.team.toLowerCase().includes(q)
      );
    });

    return pool
      .sort((a, b) => {
        if (otherPlayer) {
          const aSame = a.position === otherPlayer.position ? 1 : 0;
          const bSame = b.position === otherPlayer.position ? 1 : 0;
          if (aSame !== bSame) return bSame - aSame;
        }
        return b.minutes - a.minutes;
      })
      .slice(0, 10);
  }, [
    players,
    query,
    otherPlayer,
    sameSeasonAsOther,
    isGkLocked,
    isOutfieldLocked,
    samePosOnly,
  ]);

  const badgeClass =
    accent === "emerald"
      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
      : "border-sky-500/40 bg-sky-500/15 text-sky-300";

  const activePillClass =
    accent === "emerald"
      ? "border-emerald-500/40 bg-emerald-500/20 text-emerald-300"
      : "border-sky-500/40 bg-sky-500/20 text-sky-300";

  const selectedRole = selected ? roleMap[String(selected.id)] : null;

  const placeholderText = isGkLocked
    ? `Search ${SEASONS[seasonId].shortLabel} Goalkeepers...`
    : isOutfieldLocked
      ? `Search ${SEASONS[seasonId].shortLabel} outfield (${otherPlayer?.position} first)...`
      : `Search ${SEASONS[seasonId].shortLabel} player or club...`;

  return (
    <div className="relative min-w-0 rounded-3xl border border-white/[0.08] bg-slate-900/60 p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-md border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${badgeClass}`}
          >
            {label}
          </span>

          {/* Per-slot Season Switcher (22/23 · 23/24 · 24/25 · 25/26 · 26/27) */}
          <div
            className="inline-flex flex-wrap items-center rounded-lg border border-white/[0.08] bg-white/[0.04] p-0.5 text-[11px]"
            role="group"
            aria-label={`${label} season`}
          >
            {SEASON_IDS.map((sid) => (
              <button
                key={sid}
                type="button"
                onClick={() => onSeasonChange(sid)}
                className={`inline-flex cursor-pointer items-center gap-1 rounded-md px-1.5 py-0.5 font-semibold transition sm:px-2 ${
                  seasonId === sid
                    ? `border ${activePillClass}`
                    : "border border-transparent text-slate-400 hover:text-white"
                }`}
              >
                {SEASONS[sid].isLive && (
                  <span
                    className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                    aria-hidden="true"
                  />
                )}
                {SEASONS[sid].shortLabel}
              </button>
            ))}
          </div>

          {!selected && isGkLocked && (
            <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
              GK only
            </span>
          )}
        </div>

        {selected && (
          <button
            type="button"
            onClick={() => {
              onSelect(null);
              setQuery("");
            }}
            className="cursor-pointer text-xs font-medium text-slate-400 transition hover:text-rose-300"
          >
            Change / Clear
          </button>
        )}
      </div>

      {selected ? (
        <div className="flex min-w-0 items-center gap-3.5 sm:gap-4">
          <PlayerAvatar
            id={selected.id}
            name={getName(selected)}
            team={selected.team}
            size="md"
            seasonOverride={seasonId}
          />
          <div className="min-w-0 flex-1">
            <Link
              href={`/players/${selected.id}`}
              className="block truncate text-lg font-extrabold text-white transition hover:text-emerald-300 sm:text-xl"
            >
              {getName(selected)}
            </Link>
            <div className="mt-0.5 truncate text-xs text-slate-400">
              {selected.team} · {selected.position} · PL{" "}
              {SEASONS[seasonId].shortLabel} ·{" "}
              {selected.minutes.toLocaleString("en-US")}m
            </div>
            <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-300">
              {selected.position === "GK" && selectedRole ? (
                <>
                  <span>
                    CS: <strong>{selectedRole.clean_sheets}</strong>
                  </span>
                  <span>
                    Saves: <strong>{selectedRole.saves}</strong>
                  </span>
                  <span>
                    Prevented:{" "}
                    <strong>
                      {selectedRole.goals_prevented >= 0 ? "+" : ""}
                      {selectedRole.goals_prevented.toFixed(1)}
                    </strong>
                  </span>
                </>
              ) : selected.position === "DEF" && selectedRole && hasDef ? (
                <>
                  <span>
                    DefCon/90:{" "}
                    <strong>
                      {(selectedRole.per90.defcon_p90 ?? 0).toFixed(2)}
                    </strong>
                  </span>
                  <span>
                    Tkl/90:{" "}
                    <strong>
                      {(selectedRole.per90.tackles_p90 ?? 0).toFixed(2)}
                    </strong>
                  </span>
                  <span>
                    CBI/90:{" "}
                    <strong>
                      {(selectedRole.per90.cbi_p90 ?? 0).toFixed(2)}
                    </strong>
                  </span>
                </>
              ) : selected.position === "DEF" && selectedRole ? (
                <>
                  <span>
                    CS: <strong>{selectedRole.clean_sheets}</strong>
                  </span>
                  <span>
                    xGC/90:{" "}
                    <strong>{selectedRole.per90.xgc_p90.toFixed(2)}</strong>
                  </span>
                  <span>
                    xGI/90: <strong>{selected.per90.xgi_p90.toFixed(2)}</strong>
                  </span>
                </>
              ) : (
                <>
                  <span>
                    G/A:{" "}
                    <strong>
                      {selected.goals}/{selected.assists}
                    </strong>
                  </span>
                  <span>
                    xGI/90: <strong>{selected.per90.xgi_p90.toFixed(2)}</strong>
                  </span>
                  {hasDef && selected.position === "MID" && selectedRole && (
                    <span>
                      DefCon/90:{" "}
                      <strong>
                        {(selectedRole.per90.defcon_p90 ?? 0).toFixed(2)}
                      </strong>
                    </span>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="min-w-0">
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 200)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholderText}
            className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />

          {isOutfieldLocked && otherPlayer && (
            <label className="mt-2.5 inline-flex cursor-pointer select-none items-center gap-2 text-xs text-slate-400">
              <input
                type="checkbox"
                checked={samePosOnly}
                onChange={(e) => setSamePosOnly(e.target.checked)}
                className="h-3.5 w-3.5 accent-emerald-500"
              />
              Same position only ({otherPlayer.position})
            </label>
          )}

          {open && (
            <div className="absolute left-4 right-4 z-30 mt-2 max-h-72 overflow-x-hidden overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 shadow-2xl sm:left-5 sm:right-5">
              {suggestions.length === 0 ? (
                <div className="p-3.5 text-xs text-slate-400">
                  {players.length === 0
                    ? `Loading PL ${SEASONS[seasonId].label} archive...`
                    : `No compatible players found in PL ${SEASONS[seasonId].label}.`}
                </div>
              ) : (
                suggestions.map((p) => (
                  <button
                    key={`${seasonId}-${p.id}`}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelect(p);
                      setQuery("");
                      setOpen(false);
                    }}
                    className="flex w-full min-w-0 cursor-pointer items-center justify-between gap-2.5 px-3 py-2.5 text-left transition hover:bg-white/[0.06] sm:px-3.5"
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2.5">
                      <PlayerAvatar
                        id={p.id}
                        name={getName(p)}
                        team={p.team}
                        size="sm"
                        seasonOverride={seasonId}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm font-semibold text-white">
                          {getName(p)}
                        </div>
                        <div className="truncate text-[11px] text-slate-400">
                          {p.team} · {p.minutes.toLocaleString("en-US")}m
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
    </div>
  );
}

function CompareContent() {
  const {
    season: globalSeason,
    data: activeSeasonData,
    ensureSeasonLoaded,
    loadedVersion,
  } = useSeason();
  const searchParams = useSearchParams();
  const aParam = searchParams.get("a");
  const bParam = searchParams.get("b");
  const saParam = searchParams.get("sa");
  const sbParam = searchParams.get("sb");

  const initialSeasonA: SeasonId = isValidSeasonId(saParam)
    ? saParam
    : globalSeason;
  const initialSeasonB: SeasonId = isValidSeasonId(sbParam)
    ? sbParam
    : globalSeason;

  const [seasonA, setSeasonA] = useState<SeasonId>(initialSeasonA);
  const [seasonB, setSeasonB] = useState<SeasonId>(initialSeasonB);
  const [copiedLink, setCopiedLink] = useState(false);

  // Hydrate Neon-backed seasons (22/23, 23/24, 26/27) whenever selected
  useEffect(() => {
    void ensureSeasonLoaded(seasonA);
    void ensureSeasonLoaded(seasonB);
  }, [seasonA, seasonB, ensureSeasonLoaded]);

  const dataA = useMemo(
    () => getSeasonData(seasonA),
    [seasonA, activeSeasonData, loadedVersion]
  );
  const dataB = useMemo(
    () => getSeasonData(seasonB),
    [seasonB, activeSeasonData, loadedVersion]
  );

  const [playerA, setPlayerA] = useState<Player | null>(() =>
    aParam
      ? getSeasonData(initialSeasonA).players.find(
          (p) => p.id === Number(aParam)
        ) ?? null
      : null
  );
  const [playerB, setPlayerB] = useState<Player | null>(() =>
    bParam
      ? getSeasonData(initialSeasonB).players.find(
          (p) => p.id === Number(bParam)
        ) ?? null
      : null
  );

  const prevGlobalSeasonRef = useRef<SeasonId>(globalSeason);

  // Sync both sides when user switches global header season
  useEffect(() => {
    if (prevGlobalSeasonRef.current !== globalSeason) {
      prevGlobalSeasonRef.current = globalSeason;
      setSeasonA(globalSeason);
      setSeasonB(globalSeason);
      if (!aParam) {
        setPlayerA((prev) =>
          prev ? findMatchingPlayer(globalSeason, prev) ?? null : null
        );
      }
      if (!bParam) {
        setPlayerB((prev) =>
          prev ? findMatchingPlayer(globalSeason, prev) ?? null : null
        );
      }
    }
  }, [globalSeason, aParam, bParam]);

  useEffect(() => {
    if (aParam) {
      setPlayerA(dataA.players.find((p) => p.id === Number(aParam)) ?? null);
    }
    if (bParam) {
      setPlayerB(dataB.players.find((p) => p.id === Number(bParam)) ?? null);
    } else if (aParam) {
      setPlayerB(null);
    }
  }, [aParam, bParam, dataA.players, dataB.players]);

  async function handleSeasonAChange(next: SeasonId) {
    if (next === seasonA) return;
    const prevPlayer = playerA;
    setSeasonA(next);
    await ensureSeasonLoaded(next);
    if (prevPlayer) {
      setPlayerA(findMatchingPlayer(next, prevPlayer) ?? null);
    }
  }

  async function handleSeasonBChange(next: SeasonId) {
    if (next === seasonB) return;
    const prevPlayer = playerB;
    setSeasonB(next);
    await ensureSeasonLoaded(next);
    if (prevPlayer) {
      setPlayerB(findMatchingPlayer(next, prevPlayer) ?? null);
    }
  }

  // 1-click "Compare with prior/next season self"
  const selfOtherSeason = getOtherSeason(seasonA);
  const selfOtherMatch = useMemo(() => {
    if (!playerA) return null;
    return findMatchingPlayer(selfOtherSeason, playerA) ?? null;
  }, [playerA, selfOtherSeason, activeSeasonData, loadedVersion]);

  function compareWithSelf() {
    if (!selfOtherMatch) return;
    setSeasonB(selfOtherSeason);
    setPlayerB(selfOtherMatch);
  }

  async function copyShareLink() {
    if (!playerA || !playerB) return;
    const url = `${window.location.origin}/compare?a=${playerA.id}&b=${playerB.id}&sa=${seasonA}&sb=${seasonB}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      window.setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      window.prompt("Copy this comparison link:", url);
    }
  }

  const isCrossSeason = seasonA !== seasonB;
  const bothHaveDef =
    SEASONS[seasonA].hasDefensiveStats && SEASONS[seasonB].hasDefensiveStats;

  const isGkOutfieldMismatch =
    !!playerA &&
    !!playerB &&
    (playerA.position === "GK") !== (playerB.position === "GK");

  const isExactSameSlot =
    !!playerA && !!playerB && playerA.id === playerB.id && seasonA === seasonB;

  const isSamePlayerCrossSeason =
    !!playerA &&
    !!playerB &&
    isCrossSeason &&
    normalizeName(getName(playerA)) === normalizeName(getName(playerB));

  const isValidPair =
    !!playerA && !!playerB && !isGkOutfieldMismatch && !isExactSameSlot;

  const roleA = playerA ? dataA.roleMetrics[String(playerA.id)] : null;
  const roleB = playerB ? dataB.roleMetrics[String(playerB.id)] : null;

  const displayNameA = playerA
    ? isCrossSeason
      ? `${playerA.web_name ?? getName(playerA)} (${SEASONS[seasonA].shortLabel})`
      : getName(playerA)
    : "";
  const displayNameB = playerB
    ? isCrossSeason
      ? `${playerB.web_name ?? getName(playerB)} (${SEASONS[seasonB].shortLabel})`
      : getName(playerB)
    : "";

  const compareMode: "GK" | "DEF" | "MID_DEF" | "ATT" =
    isValidPair && playerA.position === "GK" && playerB.position === "GK"
      ? "GK"
      : isValidPair && playerA.position === "DEF" && playerB.position === "DEF"
        ? "DEF"
        : isValidPair &&
            bothHaveDef &&
            playerA.position === "MID" &&
            playerB.position === "MID"
          ? "MID_DEF"
          : "ATT";

  const metrics: MetricRow[] = isValidPair
    ? compareMode === "GK" && roleA && roleB
      ? [
          {
            label: "Goals Prevented / 90",
            a: roleA.per90.goals_prevented_p90,
            b: roleB.per90.goals_prevented_p90,
            signed: true,
          },
          {
            label: "Clean Sheets / 90",
            a: roleA.per90.clean_sheets_p90,
            b: roleB.per90.clean_sheets_p90,
          },
          {
            label: "Goals Conceded / 90 (↓)",
            a: roleA.per90.goals_conceded_p90,
            b: roleB.per90.goals_conceded_p90,
            invert: true,
          },
          {
            label: "xGC / 90 (↓)",
            a: roleA.per90.xgc_p90,
            b: roleB.per90.xgc_p90,
            invert: true,
          },
          {
            label: "Saves / 90",
            a: roleA.per90.saves_p90,
            b: roleB.per90.saves_p90,
          },
          {
            label: "BPS / 90",
            a: roleA.per90.bps_p90,
            b: roleB.per90.bps_p90,
            decimals: 1,
          },
        ]
      : compareMode === "DEF" && roleA && roleB && bothHaveDef
        ? [
            {
              label: "DefCon / 90",
              a: roleA.per90.defcon_p90 ?? 0,
              b: roleB.per90.defcon_p90 ?? 0,
            },
            {
              label: "Tackles / 90",
              a: roleA.per90.tackles_p90 ?? 0,
              b: roleB.per90.tackles_p90 ?? 0,
            },
            {
              label: "Recoveries / 90",
              a: roleA.per90.recoveries_p90 ?? 0,
              b: roleB.per90.recoveries_p90 ?? 0,
            },
            {
              label: "CBI / 90",
              a: roleA.per90.cbi_p90 ?? 0,
              b: roleB.per90.cbi_p90 ?? 0,
            },
            {
              label: "xGC / 90 (↓)",
              a: roleA.per90.xgc_p90,
              b: roleB.per90.xgc_p90,
              invert: true,
            },
            {
              label: "xGI / 90",
              a: playerA.per90.xgi_p90,
              b: playerB.per90.xgi_p90,
            },
          ]
        : compareMode === "DEF" && roleA && roleB
          ? [
              {
                label: "Clean Sheets / 90",
                a: roleA.per90.clean_sheets_p90,
                b: roleB.per90.clean_sheets_p90,
              },
              {
                label: "xGC / 90 (↓)",
                a: roleA.per90.xgc_p90,
                b: roleB.per90.xgc_p90,
                invert: true,
              },
              {
                label: "Goals Conceded / 90 (↓)",
                a: roleA.per90.goals_conceded_p90,
                b: roleB.per90.goals_conceded_p90,
                invert: true,
              },
              {
                label: "BPS / 90",
                a: roleA.per90.bps_p90,
                b: roleB.per90.bps_p90,
                decimals: 1,
              },
              {
                label: "xA / 90",
                a: playerA.per90.xa_p90,
                b: playerB.per90.xa_p90,
              },
              {
                label: "xGI / 90",
                a: playerA.per90.xgi_p90,
                b: playerB.per90.xgi_p90,
              },
            ]
          : compareMode === "MID_DEF" && roleA && roleB
            ? [
                {
                  label: "xGI / 90",
                  a: playerA.per90.xgi_p90,
                  b: playerB.per90.xgi_p90,
                },
                {
                  label: "xG / 90",
                  a: playerA.per90.xg_p90,
                  b: playerB.per90.xg_p90,
                },
                {
                  label: "xA / 90",
                  a: playerA.per90.xa_p90,
                  b: playerB.per90.xa_p90,
                },
                {
                  label: "Tackles / 90",
                  a: roleA.per90.tackles_p90 ?? 0,
                  b: roleB.per90.tackles_p90 ?? 0,
                },
                {
                  label: "Recoveries / 90",
                  a: roleA.per90.recoveries_p90 ?? 0,
                  b: roleB.per90.recoveries_p90 ?? 0,
                },
                {
                  label: "DefCon / 90",
                  a: roleA.per90.defcon_p90 ?? 0,
                  b: roleB.per90.defcon_p90 ?? 0,
                },
              ]
            : [
                {
                  label: "Goals / 90",
                  a: playerA.per90.goals_p90,
                  b: playerB.per90.goals_p90,
                },
                {
                  label: "Assists / 90",
                  a: playerA.per90.assists_p90,
                  b: playerB.per90.assists_p90,
                },
                {
                  label: "xG / 90",
                  a: playerA.per90.xg_p90,
                  b: playerB.per90.xg_p90,
                },
                {
                  label: "xA / 90",
                  a: playerA.per90.xa_p90,
                  b: playerB.per90.xa_p90,
                },
                {
                  label: "xGI / 90",
                  a: playerA.per90.xgi_p90,
                  b: playerB.per90.xgi_p90,
                },
              ]
    : [];

  function handleDownloadPng() {
    if (!isValidPair || !playerA || !playerB) return;
    const slugify = (s: string) =>
      s
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    downloadCompareCardPng({
      nameA: displayNameA,
      metaA: `${playerA.team} · ${playerA.position} · PL ${SEASONS[seasonA].shortLabel} · ${playerA.minutes.toLocaleString("en-US")}m`,
      nameB: displayNameB,
      metaB: `${playerB.team} · ${playerB.position} · PL ${SEASONS[seasonB].shortLabel} · ${playerB.minutes.toLocaleString("en-US")}m`,
      rows: metrics.slice(0, 6).map((m) => {
        const dec = m.decimals ?? 2;
        const fmt = (v: number) =>
          `${m.signed && v > 0 ? "+" : ""}${v.toFixed(dec)}`;
        return {
          label: m.label,
          valA: fmt(m.a),
          valB: fmt(m.b),
          numA: m.a,
          numB: m.b,
          lowerIsBetter: m.invert,
        };
      }),
      fileSlug: `${slugify(playerA.web_name ?? getName(playerA))}-${seasonA}-vs-${slugify(playerB.web_name ?? getName(playerB))}-${seasonB}`,
    });
  }

  const bothEligible =
    isValidPair && playerA.minutes >= 600 && playerB.minutes >= 600;

  let radarAxes: RadarAxis[] = [];
  if (isValidPair) {
    if (
      compareMode === "GK" &&
      bothEligible &&
      roleA?.percentiles &&
      roleB?.percentiles
    ) {
      radarAxes = [
        {
          label: "Prevented/90",
          valueA: roleA.percentiles.goals_prevented_p90 ?? 0,
          valueB: roleB.percentiles.goals_prevented_p90 ?? 0,
        },
        {
          label: "CS/90",
          valueA: roleA.percentiles.clean_sheets_p90 ?? 0,
          valueB: roleB.percentiles.clean_sheets_p90 ?? 0,
        },
        {
          label: "Low GC/90",
          valueA: roleA.percentiles.goals_conceded_p90 ?? 0,
          valueB: roleB.percentiles.goals_conceded_p90 ?? 0,
        },
        {
          label: "Low xGC/90",
          valueA: roleA.percentiles.xgc_p90 ?? 0,
          valueB: roleB.percentiles.xgc_p90 ?? 0,
        },
        {
          label: "Saves/90",
          valueA: roleA.percentiles.saves_p90 ?? 0,
          valueB: roleB.percentiles.saves_p90 ?? 0,
        },
      ];
    } else if (
      compareMode === "DEF" &&
      bothEligible &&
      roleA?.percentiles &&
      roleB?.percentiles &&
      bothHaveDef
    ) {
      radarAxes = [
        {
          label: "Tackles/90",
          valueA: roleA.percentiles.tackles_p90 ?? 0,
          valueB: roleB.percentiles.tackles_p90 ?? 0,
        },
        {
          label: "Recoveries/90",
          valueA: roleA.percentiles.recoveries_p90 ?? 0,
          valueB: roleB.percentiles.recoveries_p90 ?? 0,
        },
        {
          label: "CBI/90",
          valueA: roleA.percentiles.cbi_p90 ?? 0,
          valueB: roleB.percentiles.cbi_p90 ?? 0,
        },
        {
          label: "Low xGC/90",
          valueA: roleA.percentiles.xgc_p90 ?? 0,
          valueB: roleB.percentiles.xgc_p90 ?? 0,
        },
        {
          label: "xGI/90",
          valueA: playerA.percentiles?.xgi_p90 ?? 0,
          valueB: playerB.percentiles?.xgi_p90 ?? 0,
        },
      ];
    } else if (
      compareMode === "DEF" &&
      bothEligible &&
      roleA?.percentiles &&
      roleB?.percentiles
    ) {
      radarAxes = [
        {
          label: "CS/90",
          valueA: roleA.percentiles.clean_sheets_p90 ?? 0,
          valueB: roleB.percentiles.clean_sheets_p90 ?? 0,
        },
        {
          label: "Low xGC/90",
          valueA: roleA.percentiles.xgc_p90 ?? 0,
          valueB: roleB.percentiles.xgc_p90 ?? 0,
        },
        {
          label: "Low GC/90",
          valueA: roleA.percentiles.goals_conceded_p90 ?? 0,
          valueB: roleB.percentiles.goals_conceded_p90 ?? 0,
        },
        {
          label: "BPS/90",
          valueA: roleA.percentiles.bps_p90 ?? 0,
          valueB: roleB.percentiles.bps_p90 ?? 0,
        },
        {
          label: "xGI/90",
          valueA: playerA.percentiles?.xgi_p90 ?? 0,
          valueB: playerB.percentiles?.xgi_p90 ?? 0,
        },
      ];
    } else if (
      compareMode === "MID_DEF" &&
      bothEligible &&
      roleA?.percentiles &&
      roleB?.percentiles
    ) {
      radarAxes = [
        {
          label: "xG/90",
          valueA: playerA.percentiles?.xg_p90 ?? 0,
          valueB: playerB.percentiles?.xg_p90 ?? 0,
        },
        {
          label: "xA/90",
          valueA: playerA.percentiles?.xa_p90 ?? 0,
          valueB: playerB.percentiles?.xa_p90 ?? 0,
        },
        {
          label: "Tackles/90",
          valueA: roleA.percentiles.tackles_p90 ?? 0,
          valueB: roleB.percentiles.tackles_p90 ?? 0,
        },
        {
          label: "Recoveries/90",
          valueA: roleA.percentiles.recoveries_p90 ?? 0,
          valueB: roleB.percentiles.recoveries_p90 ?? 0,
        },
        {
          label: "DefCon/90",
          valueA: roleA.percentiles.defcon_p90 ?? 0,
          valueB: roleB.percentiles.defcon_p90 ?? 0,
        },
      ];
    } else if (bothEligible) {
      radarAxes = [
        {
          label: "Goals/90",
          valueA: playerA.percentiles?.goals_p90 ?? 0,
          valueB: playerB.percentiles?.goals_p90 ?? 0,
        },
        {
          label: "xG/90",
          valueA: playerA.percentiles?.xg_p90 ?? 0,
          valueB: playerB.percentiles?.xg_p90 ?? 0,
        },
        {
          label: "xGI/90",
          valueA: playerA.percentiles?.xgi_p90 ?? 0,
          valueB: playerB.percentiles?.xgi_p90 ?? 0,
        },
        {
          label: "xA/90",
          valueA: playerA.percentiles?.xa_p90 ?? 0,
          valueB: playerB.percentiles?.xa_p90 ?? 0,
        },
        {
          label: "Assists/90",
          valueA: playerA.percentiles?.assists_p90 ?? 0,
          valueB: playerB.percentiles?.assists_p90 ?? 0,
        },
      ];
    } else {
      radarAxes = metrics.slice(0, 5).map((m) => {
        const cleanLabel = m.label
          .replace(" / ", "/")
          .replace(" (↓)", "")
          .replace("Goals Conceded", "GC");

        if (m.invert) {
          const valA = Math.max(0, m.a);
          const valB = Math.max(0, m.b);
          const minVal = Math.min(valA, valB);
          const maxVal = Math.max(valA, valB);
          let scoreA = 100;
          let scoreB = 100;
          if (maxVal > 0) {
            if (minVal === 0) {
              scoreA = valA === 0 ? 100 : Math.max(15, 100 - (valA / maxVal) * 80);
              scoreB = valB === 0 ? 100 : Math.max(15, 100 - (valB / maxVal) * 80);
            } else {
              scoreA = Math.max(10, (minVal / valA) * 100);
              scoreB = Math.max(10, (minVal / valB) * 100);
            }
          }
          return {
            label: `Low ${cleanLabel}`,
            valueA: scoreA,
            valueB: scoreB,
          };
        }

        const absMax = Math.max(Math.abs(m.a), Math.abs(m.b), 0.01);
        return {
          label: cleanLabel,
          valueA: Math.max(5, (Math.max(0, m.a) / absMax) * 100),
          valueB: Math.max(5, (Math.max(0, m.b) / absMax) * 100),
        };
      });
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              {isCrossSeason
                ? `Cross-Season · PL ${SEASONS[seasonA].shortLabel} vs ${SEASONS[seasonB].shortLabel}`
                : `Premier League ${SEASONS[seasonA].label} · Position-Aware`}
            </p>
            {isSamePlayerCrossSeason && (
              <span className="rounded-full border border-sky-500/35 bg-sky-500/10 px-2 py-0.5 text-[10px] font-semibold text-sky-300">
                Season-over-Season Self
              </span>
            )}
          </div>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Head-to-Head Compare
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Compare any two compatible players — within the same season or
            across 22/23 through 26/27.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {playerA && selfOtherMatch && !isSamePlayerCrossSeason && (
            <button
              type="button"
              onClick={compareWithSelf}
              className="cursor-pointer rounded-xl border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-semibold text-sky-300 transition hover:bg-sky-500/20"
            >
              Compare with {SEASONS[selfOtherSeason].shortLabel} self
            </button>
          )}
          {isValidPair && playerA && playerB && (
            <>
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
              >
                ⬇ Download PNG
              </button>
              <button
                type="button"
                onClick={copyShareLink}
                className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                  copiedLink
                    ? "border-emerald-500/50 bg-emerald-500/20 text-emerald-300"
                    : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-emerald-500/40 hover:text-white"
                }`}
              >
                {copiedLink ? "✓ Link Copied" : "Copy Share Link"}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Dual Pickers */}
      <div className="grid gap-4 md:grid-cols-2">
        <PlayerPicker
          label="Player A"
          seasonId={seasonA}
          otherSeasonId={seasonB}
          selected={playerA}
          otherPlayer={playerB}
          players={dataA.players}
          roleMap={dataA.roleMetrics}
          hasDef={SEASONS[seasonA].hasDefensiveStats}
          onSeasonChange={handleSeasonAChange}
          onSelect={setPlayerA}
          accent="emerald"
        />
        <PlayerPicker
          label="Player B"
          seasonId={seasonB}
          otherSeasonId={seasonA}
          selected={playerB}
          otherPlayer={playerA}
          players={dataB.players}
          roleMap={dataB.roleMetrics}
          hasDef={SEASONS[seasonB].hasDefensiveStats}
          onSeasonChange={handleSeasonBChange}
          onSelect={setPlayerB}
          accent="sky"
        />
      </div>

      {/* Incompatible Pair Guardrail */}
      {isGkOutfieldMismatch && playerA && playerB && (
        <div className="mt-6 rounded-3xl border border-rose-500/35 bg-rose-500/10 p-6 text-center">
          <h2 className="text-base font-bold text-rose-200">
            Incompatible Positions ({playerA.position} vs {playerB.position})
          </h2>
          <p className="mt-2 text-sm text-slate-300">
            Goalkeepers cannot be compared directly with outfield players.
            Please choose two Goalkeepers or two outfield players.
          </p>
          <button
            type="button"
            onClick={() => setPlayerB(null)}
            className="mt-4 cursor-pointer rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Clear Player B &amp; Pick a {playerA.position}
          </button>
        </div>
      )}

      {isExactSameSlot && (
        <div className="mt-6 rounded-3xl border border-amber-500/35 bg-amber-500/10 p-6 text-center text-sm text-amber-200">
          You selected the same player in the same season. Switch one
          slot&apos;s season pill (22/23 ↔ 26/27) to compare season-over-season,
          or pick a different player.
        </div>
      )}

      {isValidPair && playerA && playerB ? (
        <div className="mt-6 space-y-6">
          {/* Cross-Season & Caution Notices */}
          {(isCrossSeason ||
            playerA.position !== playerB.position ||
            playerA.minutes < 600 ||
            playerB.minutes < 600) && (
            <div className="space-y-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              {isCrossSeason && (
                <div>
                  Cross-season mode (PL {SEASONS[seasonA].label} vs PL{" "}
                  {SEASONS[seasonB].label}): comparing shared metrics available
                  in both seasons. Radar percentiles reflect each player&apos;s
                  rank within their own season.
                </div>
              )}
              {playerA.position !== playerB.position && (
                <div>
                  Cross-position comparison: {displayNameA} ({playerA.position})
                  vs {displayNameB} ({playerB.position}). Role differences
                  affect output volume.
                </div>
              )}
              {(playerA.minutes < 600 || playerB.minutes < 600) && (
                <div>
                  Small-sample caution: at least one player has fewer than 600
                  minutes, so per-90 rates may be noisy.
                </div>
              )}
            </div>
          )}

          {/* Radar + Butterfly Bars */}
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="min-w-0 rounded-3xl border border-white/[0.08] bg-slate-900/60 p-5 sm:p-6 lg:col-span-5">
              <div className="mb-2">
                <h2 className="text-base font-bold text-white">
                  {compareMode === "GK"
                    ? "Goalkeeper Radar Overlay"
                    : compareMode === "DEF"
                      ? "Defender Radar Overlay"
                      : compareMode === "MID_DEF"
                        ? "Two-Way Midfielder Overlay"
                        : "Attacking Radar Overlay"}
                </h2>
                <p className="text-xs text-slate-400">
                  {bothEligible
                    ? isCrossSeason
                      ? "Within-season positional percentiles (0–100)"
                      : `Positional percentile ranks in PL ${SEASONS[seasonA].label} (0–100)`
                    : "Relative per-90 comparison (outer edge = better)"}
                </p>
              </div>
              <div className="pt-2">
                <RadarChart
                  axes={radarAxes}
                  labelA={displayNameA}
                  labelB={displayNameB}
                  colorA="#34d399"
                  colorB="#38bdf8"
                  size={280}
                />
              </div>
            </div>

            <div className="min-w-0 rounded-3xl border border-white/[0.08] bg-slate-900/60 p-5 sm:p-6 lg:col-span-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">
                  {compareMode === "GK"
                    ? "Goalkeeping Per-90 Breakdown"
                    : compareMode === "DEF"
                      ? "Defensive & Output Breakdown"
                      : compareMode === "MID_DEF"
                        ? "Attacking & Defensive Breakdown"
                        : "Attacking Per-90 Breakdown"}
                </h2>
                {(compareMode === "GK" || compareMode === "DEF") && (
                  <span className="text-[11px] text-slate-400">
                    (↓) = lower is better
                  </span>
                )}
              </div>

              <div className="space-y-4">
                {metrics.map((m) => {
                  const dec = m.decimals ?? 2;
                  const fmt = (v: number) =>
                    `${m.signed && v > 0 ? "+" : ""}${v.toFixed(dec)}`;
                  const aLeads = m.invert ? m.a < m.b : m.a > m.b;
                  const bLeads = m.invert ? m.b < m.a : m.b > m.a;

                  const minVal = Math.min(m.a, m.b, 0);
                  const shiftA = m.a - minVal;
                  const shiftB = m.b - minVal;
                  const maxShift = Math.max(shiftA, shiftB, 0.01);
                  const pctA = (shiftA / maxShift) * 100;
                  const pctB = (shiftB / maxShift) * 100;

                  return (
                    <div key={m.label}>
                      <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
                        <span
                          className={`shrink-0 font-bold tabular-nums ${
                            aLeads ? "text-emerald-300" : "text-slate-400"
                          }`}
                        >
                          {fmt(m.a)}
                        </span>
                        <span className="truncate text-center font-medium text-slate-300">
                          {m.label}
                        </span>
                        <span
                          className={`shrink-0 font-bold tabular-nums ${
                            bLeads ? "text-sky-300" : "text-slate-400"
                          }`}
                        >
                          {fmt(m.b)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <div className="flex justify-end overflow-hidden rounded-l-full bg-slate-800/90">
                          <div
                            className="h-2.5 rounded-l-full bg-emerald-400"
                            style={{ width: `${Math.max(4, pctA)}%` }}
                          />
                        </div>
                        <div className="overflow-hidden rounded-r-full bg-slate-800/90">
                          <div
                            className="h-2.5 rounded-r-full bg-sky-400"
                            style={{ width: `${Math.max(4, pctB)}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Role-Aware Data Readout */}
          <div className="rounded-3xl border border-white/[0.08] bg-slate-900/50 p-5 text-sm leading-relaxed text-slate-300">
            <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-emerald-400">
              Data Readout
            </div>
            {compareMode === "GK" && roleA && roleB ? (
              <p>
                <strong className="text-white">
                  {roleA.goals_prevented >= roleB.goals_prevented
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                leads on shot-stopping overperformance (Goals Prevented:{" "}
                {roleA.goals_prevented >= 0 ? "+" : ""}
                {roleA.goals_prevented.toFixed(2)} vs{" "}
                {roleB.goals_prevented >= 0 ? "+" : ""}
                {roleB.goals_prevented.toFixed(2)}). {displayNameA} has{" "}
                {roleA.clean_sheets} clean sheets and {roleA.saves} saves in{" "}
                {playerA.minutes.toLocaleString("en-US")} mins, while{" "}
                {displayNameB} has {roleB.clean_sheets} clean sheets and{" "}
                {roleB.saves} saves in {playerB.minutes.toLocaleString("en-US")}{" "}
                mins.
              </p>
            ) : compareMode === "DEF" && roleA && roleB && bothHaveDef ? (
              <p>
                On individual defensive output,{" "}
                <strong className="text-white">
                  {(roleA.per90.defcon_p90 ?? 0) >=
                  (roleB.per90.defcon_p90 ?? 0)
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                leads in Defensive Contributions per 90 (
                {Math.max(
                  roleA.per90.defcon_p90 ?? 0,
                  roleB.per90.defcon_p90 ?? 0
                ).toFixed(2)}{" "}
                vs{" "}
                {Math.min(
                  roleA.per90.defcon_p90 ?? 0,
                  roleB.per90.defcon_p90 ?? 0
                ).toFixed(2)}
                ), while{" "}
                <strong className="text-white">
                  {playerA.per90.xgi_p90 >= playerB.per90.xgi_p90
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                carries more attacking threat (
                {Math.max(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                vs{" "}
                {Math.min(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                xGI/90).
              </p>
            ) : compareMode === "DEF" && roleA && roleB ? (
              <p>
                Defensively,{" "}
                <strong className="text-white">
                  {roleA.per90.xgc_p90 <= roleB.per90.xgc_p90
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                concedes fewer expected goals per 90 (
                {Math.min(roleA.per90.xgc_p90, roleB.per90.xgc_p90).toFixed(2)}{" "}
                vs{" "}
                {Math.max(roleA.per90.xgc_p90, roleB.per90.xgc_p90).toFixed(2)}{" "}
                xGC/90), while{" "}
                <strong className="text-white">
                  {playerA.per90.xgi_p90 >= playerB.per90.xgi_p90
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                offers more attacking threat (
                {Math.max(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                vs{" "}
                {Math.min(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                xGI/90).
              </p>
            ) : compareMode === "MID_DEF" && roleA && roleB ? (
              <p>
                Going forward,{" "}
                <strong className="text-white">
                  {playerA.per90.xgi_p90 >= playerB.per90.xgi_p90
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                leads on expected goal involvement (
                {Math.max(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                vs{" "}
                {Math.min(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                xGI/90), while off the ball{" "}
                <strong className="text-white">
                  {(roleA.per90.defcon_p90 ?? 0) >=
                  (roleB.per90.defcon_p90 ?? 0)
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                dominates defensive actions (
                {Math.max(
                  roleA.per90.defcon_p90 ?? 0,
                  roleB.per90.defcon_p90 ?? 0
                ).toFixed(2)}{" "}
                vs{" "}
                {Math.min(
                  roleA.per90.defcon_p90 ?? 0,
                  roleB.per90.defcon_p90 ?? 0
                ).toFixed(2)}{" "}
                DefCon/90).
              </p>
            ) : (
              <p>
                <strong className="text-white">
                  {playerA.per90.xgi_p90 >= playerB.per90.xgi_p90
                    ? displayNameA
                    : displayNameB}
                </strong>{" "}
                leads on overall expected goal involvement (
                {Math.max(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                vs{" "}
                {Math.min(
                  playerA.per90.xgi_p90,
                  playerB.per90.xgi_p90
                ).toFixed(2)}{" "}
                xGI/90), with {displayNameA} recording {playerA.goals}G /{" "}
                {playerA.assists}A in {playerA.minutes.toLocaleString("en-US")}{" "}
                mins and {displayNameB} recording {playerB.goals}G /{" "}
                {playerB.assists}A in {playerB.minutes.toLocaleString("en-US")}{" "}
                mins.
              </p>
            )}
          </div>
        </div>
      ) : !isGkOutfieldMismatch && !isExactSameSlot ? (
        <div className="mt-6 rounded-3xl border border-dashed border-white/10 p-10 text-center text-sm text-slate-400 sm:p-12">
          Select two compatible players above — from the same season or across
          22/23 through 26/27 — to compare portraits, radar overlays, and per-90
          profiles.
        </div>
      ) : null}
    </main>
  );
}

export default function ComparePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-400">
          Loading comparison...
        </div>
      }
    >
      <CompareContent />
    </Suspense>
  );
}