"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { useSeason } from "@/components/SeasonContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import RadarChart, { type RadarAxis } from "@/components/RadarChart";
import {
  findMatchingPlayer,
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

function getName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function PlayerPicker({
  label,
  selected,
  otherPlayer,
  players,
  roleMap,
  hasDef,
  onSelect,
  accent,
}: {
  label: string;
  selected: Player | null;
  otherPlayer: Player | null;
  players: Player[];
  roleMap: Record<string, RoleMetric>;
  hasDef: boolean;
  onSelect: (p: Player | null) => void;
  accent: "emerald" | "sky";
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [samePosOnly, setSamePosOnly] = useState(false);

  const isGkLocked = otherPlayer?.position === "GK";
  const isOutfieldLocked = !!otherPlayer && otherPlayer.position !== "GK";

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();

    const pool = players.filter((p) => {
      if (otherPlayer && p.id === otherPlayer.id) return false;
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
  }, [players, query, otherPlayer, isGkLocked, isOutfieldLocked, samePosOnly]);

  const badgeClass =
    accent === "emerald"
      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
      : "border-sky-500/40 bg-sky-500/15 text-sky-300";

  const selectedRole = selected ? roleMap[String(selected.id)] : null;

  const placeholderText = isGkLocked
    ? "Search Goalkeepers only..."
    : isOutfieldLocked
      ? `Search outfield players (${otherPlayer?.position} shown first)...`
      : "Search player or club...";

  return (
    <div className="relative rounded-3xl border border-white/[0.08] bg-slate-900/60 p-4 sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span
            className={`rounded-md border px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider ${badgeClass}`}
          >
            {label}
          </span>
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
            className="text-xs font-medium text-slate-400 transition hover:text-rose-300"
          >
            Change / Clear
          </button>
        )}
      </div>

      {selected ? (
        <div className="flex items-center gap-3.5 sm:gap-4">
          <PlayerAvatar
            id={selected.id}
            name={getName(selected)}
            team={selected.team}
            size="md"
          />
          <div className="min-w-0 flex-1">
            <Link
              href={`/players/${selected.id}`}
              className="block truncate text-lg font-extrabold text-white transition hover:text-emerald-300 sm:text-xl"
            >
              {getName(selected)}
            </Link>
            <div className="mt-0.5 text-xs text-slate-400">
              {selected.team} · {selected.position} · Age{" "}
              {selected.age ?? "N/A"} · {selected.minutes.toLocaleString()}m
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
        <div>
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholderText}
            className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-4 py-3 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />

          {isOutfieldLocked && otherPlayer && (
            <label className="mt-2.5 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-400 select-none">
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
            <div className="absolute left-4 right-4 z-30 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-white/10 bg-slate-950 shadow-2xl sm:left-5 sm:right-5">
              {suggestions.length === 0 ? (
                <div className="p-3.5 text-xs text-slate-400">
                  No compatible players found.
                </div>
              ) : (
                suggestions.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onMouseDown={() => {
                      onSelect(p);
                      setQuery("");
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between gap-3 px-3.5 py-2.5 text-left text-sm transition hover:bg-white/[0.06]"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <PlayerAvatar
                        id={p.id}
                        name={getName(p)}
                        team={p.team}
                        size="sm"
                      />
                      <span className="truncate font-semibold text-white">
                        {getName(p)}
                      </span>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">
                      {p.team} · {p.position}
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
  const { season, seasonMeta, data } = useSeason();
  const players = data.players;
  const roleMap = data.roleMetrics;
  const hasDef = seasonMeta.hasDefensiveStats;

  const searchParams = useSearchParams();
  const aParam = searchParams.get("a");
  const bParam = searchParams.get("b");

  const [playerA, setPlayerA] = useState<Player | null>(() =>
    aParam ? players.find((p) => p.id === Number(aParam)) ?? null : null
  );
  const [playerB, setPlayerB] = useState<Player | null>(() =>
    bParam ? players.find((p) => p.id === Number(bParam)) ?? null : null
  );

  const prevSeasonRef = useRef<SeasonId>(season);

  useEffect(() => {
    if (prevSeasonRef.current !== season) {
      prevSeasonRef.current = season;
      if (!aParam) {
        setPlayerA((prev) =>
          prev ? findMatchingPlayer(season, prev) ?? null : null
        );
      }
      if (!bParam) {
        setPlayerB((prev) =>
          prev ? findMatchingPlayer(season, prev) ?? null : null
        );
      }
    }
  }, [season, aParam, bParam]);

  useEffect(() => {
    if (aParam) {
      setPlayerA(players.find((p) => p.id === Number(aParam)) ?? null);
    }
    if (bParam) {
      setPlayerB(players.find((p) => p.id === Number(bParam)) ?? null);
    } else if (aParam) {
      setPlayerB(null);
    }
  }, [aParam, bParam, players]);

  function loadDemo() {
    const salah = players.find((p) =>
      getName(p).toLowerCase().includes("salah")
    );
    const palmer = players.find((p) =>
      getName(p).toLowerCase().includes("palmer")
    );
    if (salah) setPlayerA(salah);
    if (palmer) setPlayerB(palmer);
  }

  const isGkOutfieldMismatch =
    !!playerA &&
    !!playerB &&
    (playerA.position === "GK") !== (playerB.position === "GK");
  const isSamePlayer = !!playerA && !!playerB && playerA.id === playerB.id;
  const isValidPair =
    !!playerA && !!playerB && !isGkOutfieldMismatch && !isSamePlayer;

  const roleA = playerA ? roleMap[String(playerA.id)] : null;
  const roleB = playerB ? roleMap[String(playerB.id)] : null;

  const compareMode: "GK" | "DEF" | "MID_2526" | "ATT" =
    isValidPair && playerA.position === "GK" && playerB.position === "GK"
      ? "GK"
      : isValidPair && playerA.position === "DEF" && playerB.position === "DEF"
        ? "DEF"
        : isValidPair &&
            hasDef &&
            playerA.position === "MID" &&
            playerB.position === "MID"
          ? "MID_2526"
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
      : compareMode === "DEF" && roleA && roleB && hasDef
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
          : compareMode === "MID_2526" && roleA && roleB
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
      hasDef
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
      compareMode === "MID_2526" &&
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
        const absMax = Math.max(Math.abs(m.a), Math.abs(m.b), 0.01);
        return {
          label: m.label.replace(" / ", "/").replace(" (↓)", ""),
          valueA: Math.max(5, (Math.max(0, m.a) / absMax) * 100),
          valueB: Math.max(5, (Math.max(0, m.b) / absMax) * 100),
        };
      });
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
            Premier League {seasonMeta.label} · Position-Aware
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
            Head-to-Head Compare
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Goalkeepers compare strictly with Goalkeepers; outfield metrics and
            radar axes adapt automatically by role.
          </p>
        </div>

        {!playerA && !playerB && (
          <button
            type="button"
            onClick={loadDemo}
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20"
          >
            Try: Salah vs Palmer
          </button>
        )}
      </div>

      {/* Dual Pickers */}
      <div className="grid gap-4 md:grid-cols-2">
        <PlayerPicker
          label="Player A"
          selected={playerA}
          otherPlayer={playerB}
          players={players}
          roleMap={roleMap}
          hasDef={hasDef}
          onSelect={setPlayerA}
          accent="emerald"
        />
        <PlayerPicker
          label="Player B"
          selected={playerB}
          otherPlayer={playerA}
          players={players}
          roleMap={roleMap}
          hasDef={hasDef}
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
            className="mt-4 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            Clear Player B &amp; Pick a {playerA.position}
          </button>
        </div>
      )}

      {isSamePlayer && (
        <div className="mt-6 rounded-3xl border border-amber-500/35 bg-amber-500/10 p-6 text-center text-sm text-amber-200">
          You selected the same player on both sides. Clear one side to choose a
          different player.
        </div>
      )}

      {isValidPair && playerA && playerB ? (
        <div className="mt-6 space-y-6">
          {/* Warnings */}
          {(playerA.position !== playerB.position ||
            playerA.minutes < 600 ||
            playerB.minutes < 600) && (
            <div className="space-y-1.5 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
              {playerA.position !== playerB.position && (
                <div>
                  Cross-position comparison: {getName(playerA)} (
                  {playerA.position}) vs {getName(playerB)} ({playerB.position}
                  ). Role differences affect output volume.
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
            <div className="rounded-3xl border border-white/[0.08] bg-slate-900/60 p-5 sm:p-6 lg:col-span-5">
              <div className="mb-2">
                <h2 className="text-base font-bold text-white">
                  {compareMode === "GK"
                    ? "Goalkeeper Radar Overlay"
                    : compareMode === "DEF"
                      ? "Defender Radar Overlay"
                      : compareMode === "MID_2526"
                        ? "Two-Way Midfielder Overlay"
                        : "Attacking Radar Overlay"}
                </h2>
                <p className="text-xs text-slate-400">
                  {bothEligible
                    ? `Positional percentile ranks in PL ${seasonMeta.label} (0–100)`
                    : "Relative per-90 comparison"}
                </p>
              </div>
              <div className="pt-2">
                <RadarChart
                  axes={radarAxes}
                  labelA={getName(playerA)}
                  labelB={getName(playerB)}
                  colorA="#34d399"
                  colorB="#38bdf8"
                  size={280}
                />
              </div>
            </div>

            <div className="rounded-3xl border border-white/[0.08] bg-slate-900/60 p-5 sm:p-6 lg:col-span-7">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold text-white">
                  {compareMode === "GK"
                    ? "Goalkeeping Per-90 Breakdown"
                    : compareMode === "DEF"
                      ? "Defensive & Output Breakdown"
                      : compareMode === "MID_2526"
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
                    ? getName(playerA)
                    : getName(playerB)}
                </strong>{" "}
                leads on shot-stopping overperformance (Goals Prevented:{" "}
                {roleA.goals_prevented >= 0 ? "+" : ""}
                {roleA.goals_prevented.toFixed(2)} vs{" "}
                {roleB.goals_prevented >= 0 ? "+" : ""}
                {roleB.goals_prevented.toFixed(2)}). {getName(playerA)} has{" "}
                {roleA.clean_sheets} clean sheets and {roleA.saves} saves in{" "}
                {playerA.minutes.toLocaleString()} mins, while{" "}
                {getName(playerB)} has {roleB.clean_sheets} clean sheets and{" "}
                {roleB.saves} saves in {playerB.minutes.toLocaleString()} mins.
              </p>
            ) : compareMode === "DEF" && roleA && roleB && hasDef ? (
              <p>
                On individual defensive output,{" "}
                <strong className="text-white">
                  {(roleA.per90.defcon_p90 ?? 0) >=
                  (roleB.per90.defcon_p90 ?? 0)
                    ? getName(playerA)
                    : getName(playerB)}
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
                    ? getName(playerA)
                    : getName(playerB)}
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
                    ? getName(playerA)
                    : getName(playerB)}
                </strong>{" "}
                concedes fewer expected goals per 90 (
                {Math.min(roleA.per90.xgc_p90, roleB.per90.xgc_p90).toFixed(2)}{" "}
                vs{" "}
                {Math.max(roleA.per90.xgc_p90, roleB.per90.xgc_p90).toFixed(2)}{" "}
                xGC/90), while{" "}
                <strong className="text-white">
                  {playerA.per90.xgi_p90 >= playerB.per90.xgi_p90
                    ? getName(playerA)
                    : getName(playerB)}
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
            ) : compareMode === "MID_2526" && roleA && roleB ? (
              <p>
                Going forward,{" "}
                <strong className="text-white">
                  {playerA.per90.xgi_p90 >= playerB.per90.xgi_p90
                    ? getName(playerA)
                    : getName(playerB)}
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
                    ? getName(playerA)
                    : getName(playerB)}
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
                    ? getName(playerA)
                    : getName(playerB)}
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
                xGI/90), with {getName(playerA)} recording {playerA.goals}G /{" "}
                {playerA.assists}A in {playerA.minutes.toLocaleString()} mins
                and {getName(playerB)} recording {playerB.goals}G /{" "}
                {playerB.assists}A in {playerB.minutes.toLocaleString()} mins.
              </p>
            )}
          </div>
        </div>
      ) : !isGkOutfieldMismatch && !isSamePlayer ? (
        <div className="mt-6 rounded-3xl border border-dashed border-white/10 p-12 text-center text-sm text-slate-400">
          Select two compatible players above to compare their portraits,
          role-aware radar overlays, and Premier League {seasonMeta.label}{" "}
          per-90 profiles.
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