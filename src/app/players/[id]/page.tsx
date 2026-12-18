"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useSeason } from "@/components/SeasonContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import { WatchlistButton } from "@/components/WatchlistButton";
import RadarChart, { type RadarAxis } from "@/components/RadarChart";
import { getClubAccent } from "@/components/clubTheme";
import type { Player } from "@/lib/seasonData";

function getName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function formatOrdinal(n: number): string {
  const v = Math.round(n);
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${v}th`;
  switch (v % 10) {
    case 1:
      return `${v}st`;
    case 2:
      return `${v}nd`;
    case 3:
      return `${v}rd`;
    default:
      return `${v}th`;
  }
}

function tierStyle(pct: number): { bar: string; badge: string; label: string } {
  if (pct >= 80)
    return {
      bar: "bg-emerald-400",
      badge: "text-emerald-300 bg-emerald-500/15 border-emerald-500/30",
      label: "Elite",
    };
  if (pct >= 55)
    return {
      bar: "bg-sky-400",
      badge: "text-sky-300 bg-sky-500/15 border-sky-500/30",
      label: "Strong",
    };
  if (pct >= 30)
    return {
      bar: "bg-amber-400",
      badge: "text-amber-300 bg-amber-500/15 border-amber-500/30",
      label: "Avg",
    };
  return {
    bar: "bg-rose-400",
    badge: "text-rose-300 bg-rose-500/15 border-rose-500/30",
    label: "Low",
  };
}

function PlayerProfileContent() {
  const params = useParams<{ id: string }>();
  const { season, seasonMeta, data } = useSeason();
  const players = data.players;
  const similarMap = data.similar;
  const roleMap = data.roleMetrics;
  const hasDef = seasonMeta.hasDefensiveStats;

  const player = useMemo(
    () => players.find((p) => p.id === Number(params.id)),
    [players, params.id]
  );

  if (!player) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-16 text-center text-slate-300">
        <h1 className="text-2xl font-bold text-white">Player Not Found</h1>
        <p className="mt-2 text-sm text-slate-400">
          No Premier League {seasonMeta.label} player matches ID #{params.id}.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          ← Back to Explore
        </Link>
      </main>
    );
  }

  const accent = getClubAccent(player.team);
  const eligible = player.minutes >= 600;
  const attPct = player.percentiles ?? {};
  const role = roleMap[String(player.id)];
  const rolePct = role?.percentiles ?? null;
  const finishingDiff = player.goals - player.xg;

  // Position-aware KPI cards
  const kpis =
    player.position === "GK" && role
      ? [
          { label: "Clean Sheets", val: role.clean_sheets },
          { label: "Saves", val: role.saves },
          { label: "Goals Conceded", val: role.goals_conceded },
          { label: "xG Conceded", val: role.xgc.toFixed(1) },
          {
            label: "Goals Prevented",
            val: `${role.goals_prevented >= 0 ? "+" : ""}${role.goals_prevented.toFixed(2)}`,
          },
          { label: "Pens Saved", val: role.penalties_saved },
        ]
      : player.position === "DEF" && role && hasDef
        ? [
            { label: "DefCon", val: role.defensive_contribution ?? 0 },
            { label: "Tackles", val: role.tackles ?? 0 },
            { label: "Recoveries", val: role.recoveries ?? 0 },
            { label: "CBI", val: role.cbi ?? 0 },
            { label: "Clean Sheets", val: role.clean_sheets },
            { label: "xGI", val: player.xgi.toFixed(2) },
          ]
        : player.position === "DEF" && role
          ? [
              { label: "Clean Sheets", val: role.clean_sheets },
              { label: "Goals Conceded", val: role.goals_conceded },
              { label: "xG Conceded", val: role.xgc.toFixed(1) },
              { label: "Goals", val: player.goals },
              { label: "Assists", val: player.assists },
              { label: "xGI", val: player.xgi.toFixed(2) },
            ]
          : player.position === "MID" && role && hasDef
            ? [
                { label: "Goals", val: player.goals },
                { label: "Assists", val: player.assists },
                { label: "xGI", val: player.xgi.toFixed(2) },
                { label: "Tackles", val: role.tackles ?? 0 },
                { label: "Recoveries", val: role.recoveries ?? 0 },
                { label: "DefCon", val: role.defensive_contribution ?? 0 },
              ]
            : [
                { label: "Goals", val: player.goals },
                { label: "Assists", val: player.assists },
                { label: "xG", val: player.xg.toFixed(2) },
                { label: "xA", val: player.xa.toFixed(2) },
                { label: "xGI", val: player.xgi.toFixed(2) },
                { label: "Clean Sheets", val: player.clean_sheets ?? 0 },
              ];

  // Position-aware Percentile Rows
  const percentileRows: {
    label: string;
    title?: string;
    value: string;
    pct: number | null;
  }[] =
    player.position === "GK" && role
      ? [
          {
            label: "Goals Prevented / 90",
            value: `${role.per90.goals_prevented_p90 >= 0 ? "+" : ""}${role.per90.goals_prevented_p90.toFixed(2)}`,
            pct: rolePct?.goals_prevented_p90 ?? null,
          },
          {
            label: "Clean Sheets / 90",
            value: role.per90.clean_sheets_p90.toFixed(2),
            pct: rolePct?.clean_sheets_p90 ?? null,
          },
          {
            label: "Goals Conceded / 90 (↓)",
            value: role.per90.goals_conceded_p90.toFixed(2),
            pct: rolePct?.goals_conceded_p90 ?? null,
          },
          {
            label: "xGC / 90 (↓)",
            value: role.per90.xgc_p90.toFixed(2),
            pct: rolePct?.xgc_p90 ?? null,
          },
          {
            label: "Saves / 90",
            value: role.per90.saves_p90.toFixed(2),
            pct: rolePct?.saves_p90 ?? null,
          },
          {
            label: "BPS / 90",
            value: role.per90.bps_p90.toFixed(1),
            pct: rolePct?.bps_p90 ?? null,
          },
        ]
      : player.position === "DEF" && role && hasDef
        ? [
            {
              label: "DefCon / 90",
              title: "Defensive Contributions per 90",
              value: (role.per90.defcon_p90 ?? 0).toFixed(2),
              pct: rolePct?.defcon_p90 ?? null,
            },
            {
              label: "Tackles / 90",
              value: (role.per90.tackles_p90 ?? 0).toFixed(2),
              pct: rolePct?.tackles_p90 ?? null,
            },
            {
              label: "Recoveries / 90",
              value: (role.per90.recoveries_p90 ?? 0).toFixed(2),
              pct: rolePct?.recoveries_p90 ?? null,
            },
            {
              label: "CBI / 90",
              title: "Clearances, Blocks & Interceptions per 90",
              value: (role.per90.cbi_p90 ?? 0).toFixed(2),
              pct: rolePct?.cbi_p90 ?? null,
            },
            {
              label: "xGC / 90 (↓)",
              value: role.per90.xgc_p90.toFixed(2),
              pct: rolePct?.xgc_p90 ?? null,
            },
            {
              label: "xGI / 90",
              value: player.per90.xgi_p90.toFixed(2),
              pct: attPct.xgi_p90 ?? null,
            },
          ]
        : player.position === "DEF" && role
          ? [
              {
                label: "Clean Sheets / 90",
                value: role.per90.clean_sheets_p90.toFixed(2),
                pct: rolePct?.clean_sheets_p90 ?? null,
              },
              {
                label: "xGC / 90 (↓)",
                value: role.per90.xgc_p90.toFixed(2),
                pct: rolePct?.xgc_p90 ?? null,
              },
              {
                label: "Goals Conceded / 90 (↓)",
                value: role.per90.goals_conceded_p90.toFixed(2),
                pct: rolePct?.goals_conceded_p90 ?? null,
              },
              {
                label: "BPS / 90",
                value: role.per90.bps_p90.toFixed(1),
                pct: rolePct?.bps_p90 ?? null,
              },
              {
                label: "xA / 90",
                value: player.per90.xa_p90.toFixed(2),
                pct: attPct.xa_p90 ?? null,
              },
              {
                label: "xGI / 90",
                value: player.per90.xgi_p90.toFixed(2),
                pct: attPct.xgi_p90 ?? null,
              },
            ]
          : player.position === "MID" && role && hasDef
            ? [
                {
                  label: "xG / 90",
                  value: player.per90.xg_p90.toFixed(2),
                  pct: attPct.xg_p90 ?? null,
                },
                {
                  label: "xA / 90",
                  value: player.per90.xa_p90.toFixed(2),
                  pct: attPct.xa_p90 ?? null,
                },
                {
                  label: "xGI / 90",
                  value: player.per90.xgi_p90.toFixed(2),
                  pct: attPct.xgi_p90 ?? null,
                },
                {
                  label: "Tackles / 90",
                  value: (role.per90.tackles_p90 ?? 0).toFixed(2),
                  pct: rolePct?.tackles_p90 ?? null,
                },
                {
                  label: "Recoveries / 90",
                  value: (role.per90.recoveries_p90 ?? 0).toFixed(2),
                  pct: rolePct?.recoveries_p90 ?? null,
                },
                {
                  label: "DefCon / 90",
                  title: "Defensive Contributions per 90",
                  value: (role.per90.defcon_p90 ?? 0).toFixed(2),
                  pct: rolePct?.defcon_p90 ?? null,
                },
              ]
            : [
                {
                  label: "Goals / 90",
                  value: player.per90.goals_p90.toFixed(2),
                  pct: attPct.goals_p90 ?? null,
                },
                {
                  label: "Assists / 90",
                  value: player.per90.assists_p90.toFixed(2),
                  pct: attPct.assists_p90 ?? null,
                },
                {
                  label: "xG / 90",
                  value: player.per90.xg_p90.toFixed(2),
                  pct: attPct.xg_p90 ?? null,
                },
                {
                  label: "xA / 90",
                  value: player.per90.xa_p90.toFixed(2),
                  pct: attPct.xa_p90 ?? null,
                },
                {
                  label: "xGI / 90",
                  value: player.per90.xgi_p90.toFixed(2),
                  pct: attPct.xgi_p90 ?? null,
                },
              ];

  // Position-aware 5-axis Radar Chart
  let radarAxes: RadarAxis[] = [];
  if (eligible) {
    if (player.position === "GK" && rolePct) {
      radarAxes = [
        { label: "Prevented/90", valueA: rolePct.goals_prevented_p90 ?? 0 },
        { label: "CS/90", valueA: rolePct.clean_sheets_p90 ?? 0 },
        { label: "Low GC/90", valueA: rolePct.goals_conceded_p90 ?? 0 },
        { label: "Low xGC/90", valueA: rolePct.xgc_p90 ?? 0 },
        { label: "Saves/90", valueA: rolePct.saves_p90 ?? 0 },
      ];
    } else if (player.position === "DEF" && rolePct && hasDef) {
      radarAxes = [
        { label: "Tackles/90", valueA: rolePct.tackles_p90 ?? 0 },
        { label: "Recoveries/90", valueA: rolePct.recoveries_p90 ?? 0 },
        { label: "CBI/90", valueA: rolePct.cbi_p90 ?? 0 },
        { label: "Low xGC/90", valueA: rolePct.xgc_p90 ?? 0 },
        { label: "xGI/90", valueA: attPct.xgi_p90 ?? 0 },
      ];
    } else if (player.position === "DEF" && rolePct) {
      radarAxes = [
        { label: "CS/90", valueA: rolePct.clean_sheets_p90 ?? 0 },
        { label: "Low xGC/90", valueA: rolePct.xgc_p90 ?? 0 },
        { label: "Low GC/90", valueA: rolePct.goals_conceded_p90 ?? 0 },
        { label: "BPS/90", valueA: rolePct.bps_p90 ?? 0 },
        { label: "xGI/90", valueA: attPct.xgi_p90 ?? 0 },
      ];
    } else if (player.position === "MID" && rolePct && hasDef) {
      radarAxes = [
        { label: "xG/90", valueA: attPct.xg_p90 ?? 0 },
        { label: "xA/90", valueA: attPct.xa_p90 ?? 0 },
        { label: "Tackles/90", valueA: rolePct.tackles_p90 ?? 0 },
        { label: "Recoveries/90", valueA: rolePct.recoveries_p90 ?? 0 },
        { label: "DefCon/90", valueA: rolePct.defcon_p90 ?? 0 },
      ];
    } else {
      radarAxes = [
        { label: "Goals/90", valueA: attPct.goals_p90 ?? 0 },
        { label: "xG/90", valueA: attPct.xg_p90 ?? 0 },
        { label: "xGI/90", valueA: attPct.xgi_p90 ?? 0 },
        { label: "xA/90", valueA: attPct.xa_p90 ?? 0 },
        { label: "Assists/90", valueA: attPct.assists_p90 ?? 0 },
      ];
    }
  }

  const similarList = (similarMap[String(player.id)] ?? [])
    .map((entry) => {
      const match = players.find((p) => p.id === entry.id);
      return match ? { player: match, similarity: entry.similarity } : null;
    })
    .filter(
      (item): item is { player: Player; similarity: number } => item !== null
    );

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      {/* Top Breadcrumb & Action */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/"
          className="text-xs font-medium text-slate-400 transition hover:text-white"
        >
          ← Back to Explore
        </Link>
        <div className="flex items-center gap-2">
          <WatchlistButton id={player.id} season={season} variant="pill" />
          <Link
            href={`/compare?a=${player.id}`}
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/15 transition hover:bg-emerald-400"
          >
            Compare Player →
          </Link>
        </div>
      </div>

      {/* Hero Card with Portrait & Club Gradient */}
      <section
        className={`relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br ${accent.gradient} p-5 sm:p-8`}
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
          <PlayerAvatar
            id={player.id}
            name={getName(player)}
            team={player.team}
            size="lg"
          />

          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md border px-2.5 py-0.5 text-xs font-bold ${accent.badge}`}
              >
                {player.position}
              </span>
              <span className="rounded-md border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-xs font-medium text-slate-200">
                {player.team}
              </span>
              <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-semibold text-emerald-300">
                PL {seasonMeta.label}
              </span>
              <span className="text-xs text-slate-400">
                Age {player.age ?? "N/A"}
              </span>
              <span className="text-xs text-slate-600">•</span>
              <span className="text-xs text-slate-300">
                {player.minutes.toLocaleString("en-US")} mins
                {player.starts !== undefined ? ` (${player.starts} starts)` : ""}
              </span>
            </div>

            <h1 className="mt-2.5 break-words text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
              {getName(player)}
            </h1>

            {/* Role-specific quick summary line */}
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-300">
              {player.position === "GK" && role ? (
                <>
                  <span>
                    Goals Prevented:{" "}
                    <strong
                      className={
                        role.goals_prevented >= 0
                          ? "text-emerald-300"
                          : "text-rose-300"
                      }
                    >
                      {role.goals_prevented >= 0 ? "+" : ""}
                      {role.goals_prevented.toFixed(2)}
                    </strong>
                  </span>
                  <span className="text-slate-600">|</span>
                  <span>
                    Saves / 90:{" "}
                    <strong className="text-white">
                      {role.per90.saves_p90.toFixed(2)}
                    </strong>
                  </span>
                </>
              ) : player.position === "DEF" && role && hasDef ? (
                <>
                  <span>
                    DefCon / 90:{" "}
                    <strong className="text-emerald-300">
                      {(role.per90.defcon_p90 ?? 0).toFixed(2)}
                    </strong>
                  </span>
                  <span className="text-slate-600">|</span>
                  <span>
                    Tackles / 90:{" "}
                    <strong className="text-white">
                      {(role.per90.tackles_p90 ?? 0).toFixed(2)}
                    </strong>
                  </span>
                  <span className="text-slate-600">|</span>
                  <span>
                    CBI / 90:{" "}
                    <strong className="text-white">
                      {(role.per90.cbi_p90 ?? 0).toFixed(2)}
                    </strong>
                  </span>
                </>
              ) : player.position === "DEF" && role ? (
                <>
                  <span>
                    xGC / 90:{" "}
                    <strong className="text-white">
                      {role.per90.xgc_p90.toFixed(2)}
                    </strong>
                  </span>
                  <span className="text-slate-600">|</span>
                  <span>
                    Clean Sheets / 90:{" "}
                    <strong className="text-emerald-300">
                      {role.per90.clean_sheets_p90.toFixed(2)}
                    </strong>
                  </span>
                </>
              ) : (
                <>
                  <span>
                    Finishing vs xG:{" "}
                    <strong
                      className={
                        finishingDiff >= 0 ? "text-emerald-300" : "text-rose-300"
                      }
                    >
                      {finishingDiff >= 0 ? "+" : ""}
                      {finishingDiff.toFixed(2)}
                    </strong>
                  </span>
                  <span className="text-slate-600">|</span>
                  <span>
                    xGI / 90:{" "}
                    <strong className="text-white">
                      {player.per90.xgi_p90.toFixed(2)}
                    </strong>
                  </span>
                  {hasDef && player.position === "MID" && role && (
                    <>
                      <span className="text-slate-600">|</span>
                      <span>
                        DefCon / 90:{" "}
                        <strong className="text-sky-300">
                          {(role.per90.defcon_p90 ?? 0).toFixed(2)}
                        </strong>
                      </span>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Role-Aware KPI Strip */}
        <div className="mt-6 grid grid-cols-2 gap-2.5 sm:mt-7 sm:grid-cols-3 sm:gap-3 md:grid-cols-6">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-white/[0.08] bg-slate-950/60 p-3 text-center backdrop-blur sm:p-3.5"
            >
              <div className="text-[10px] uppercase tracking-wider text-slate-400 sm:text-[11px]">
                {kpi.label}
              </div>
              <div className="mt-1 text-xl font-extrabold tabular-nums text-white sm:text-2xl">
                {kpi.val}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Radar + Percentile Bars Grid */}
      <section className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Radar Panel */}
        <div className="min-w-0 rounded-3xl border border-white/[0.08] bg-slate-900/60 p-5 sm:p-6 lg:col-span-5">
          <div className="mb-3">
            <h2 className="text-base font-bold text-white">
              {player.position === "GK"
                ? "Goalkeeper Radar"
                : player.position === "DEF"
                  ? "Defender Profile Radar"
                  : player.position === "MID" && hasDef
                    ? "Two-Way Midfielder Radar"
                    : `Positional Radar (${player.position})`}
            </h2>
            <p className="text-xs text-slate-400">
              Percentile ranks vs PL {seasonMeta.label} {player.position}s (600+
              mins)
            </p>
          </div>

          {radarAxes.length >= 3 ? (
            <div className="pt-2">
              <RadarChart
                axes={radarAxes}
                labelA={getName(player)}
                colorA={accent.hex}
                size={270}
              />
            </div>
          ) : (
            <div className="flex h-60 items-center justify-center rounded-2xl border border-dashed border-white/10 p-6 text-center text-xs text-slate-400">
              Radar requires at least 600 minutes played ({player.minutes} mins
              recorded).
            </div>
          )}
        </div>

        {/* Percentile Bars Panel */}
        <div className="min-w-0 rounded-3xl border border-white/[0.08] bg-slate-900/60 p-5 sm:p-6 lg:col-span-7">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-white">
                {player.position === "GK"
                  ? "Goalkeeping Positional Percentiles"
                  : player.position === "DEF"
                    ? "Defensive & Output Percentiles"
                    : player.position === "MID" && hasDef
                      ? "Attacking & Defensive Percentiles"
                      : "Per-90 Positional Percentiles"}
              </h2>
              <p className="text-xs text-slate-400">
                Benchmark: PL {seasonMeta.label} ({player.position}, 600+ mins)
              </p>
            </div>
          </div>

          {!eligible ? (
            <div className="rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">
              Positional percentiles are hidden for players under 600 minutes (
              {player.minutes} mins played) to prevent small-sample distortion.
            </div>
          ) : (
            <div className="space-y-4">
              {percentileRows.map((row) => {
                const pct = row.pct ?? 0;
                const tier = tierStyle(pct);
                return (
                  <div key={row.label}>
                    <div className="mb-1.5 flex items-center justify-between gap-2 text-xs sm:text-sm">
                      <span
                        title={row.title}
                        className="truncate font-medium text-slate-200"
                      >
                        {row.label}
                      </span>
                      <div className="flex shrink-0 items-center gap-2">
                        <span className="font-bold tabular-nums text-white">
                          {row.value}
                        </span>
                        <span
                          className={`whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-semibold tabular-nums ${tier.badge}`}
                        >
                          {row.pct !== null
                            ? `${formatOrdinal(pct)} · ${tier.label}`
                            : "N/A"}
                        </span>
                      </div>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90">
                      <div
                        className={`h-full rounded-full transition-all ${tier.bar}`}
                        style={{
                          width: `${Math.max(3, Math.min(100, pct))}%`,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* Similar Statistical Profiles */}
      <section className="mt-6 overflow-hidden rounded-3xl border border-white/[0.08] bg-slate-900/60 p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-white">
              Similar Statistical Profiles
            </h2>
            <p className="text-xs text-slate-400">
              Same-position PL {seasonMeta.label} players (600+ mins) ranked by
              normalized per-90 similarity
            </p>
          </div>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-medium text-slate-300">
            FDL Similarity Engine
          </span>
        </div>

        {!eligible || similarList.length === 0 ? (
          <div className="rounded-2xl border border-white/[0.06] bg-slate-950/60 p-4 text-sm text-slate-400">
            Similar player matching requires at least 600 minutes played.
          </div>
        ) : (
          <div className="grid gap-3.5 md:grid-cols-2">
            {similarList.map(({ player: sim, similarity }, idx) => {
              const simRole = roleMap[String(sim.id)];
              return (
                <div
                  key={sim.id}
                  className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-white/[0.07] bg-slate-950/70 p-4 transition hover:border-emerald-500/40"
                >
                  <div className="flex min-w-0 items-center justify-between gap-2.5">
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <PlayerAvatar
                        id={sim.id}
                        name={getName(sim)}
                        team={sim.team}
                        size="sm"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[11px] text-slate-400">
                          #{idx + 1} · {sim.team} · Age {sim.age ?? "N/A"} ·{" "}
                          {sim.minutes.toLocaleString("en-US")}m
                        </div>
                        <Link
                          href={`/players/${sim.id}`}
                          className="mt-0.5 block truncate text-base font-bold text-white hover:text-emerald-300"
                        >
                          {getName(sim)}
                        </Link>
                      </div>
                    </div>

                    <span className="shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-xs font-bold tabular-nums text-emerald-300">
                      {similarity.toFixed(1)}%
                    </span>
                  </div>

                  <div className="mt-3.5 flex flex-col gap-2 border-t border-white/[0.06] pt-3 text-xs text-slate-300 sm:flex-row sm:items-center sm:justify-between">
                    {sim.position === "GK" && simRole ? (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          Saves/90:{" "}
                          <strong>{simRole.per90.saves_p90.toFixed(2)}</strong>
                        </span>
                        <span>
                          CS/90:{" "}
                          <strong>
                            {simRole.per90.clean_sheets_p90.toFixed(2)}
                          </strong>
                        </span>
                        <span>
                          GC/90:{" "}
                          <strong>
                            {simRole.per90.goals_conceded_p90.toFixed(2)}
                          </strong>
                        </span>
                      </div>
                    ) : sim.position === "DEF" && simRole && hasDef ? (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          DefCon:{" "}
                          <strong>
                            {(simRole.per90.defcon_p90 ?? 0).toFixed(2)}
                          </strong>
                        </span>
                        <span>
                          Tkl/90:{" "}
                          <strong>
                            {(simRole.per90.tackles_p90 ?? 0).toFixed(2)}
                          </strong>
                        </span>
                        <span>
                          CBI/90:{" "}
                          <strong>
                            {(simRole.per90.cbi_p90 ?? 0).toFixed(2)}
                          </strong>
                        </span>
                      </div>
                    ) : sim.position === "DEF" && simRole ? (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          CS/90:{" "}
                          <strong>
                            {simRole.per90.clean_sheets_p90.toFixed(2)}
                          </strong>
                        </span>
                        <span>
                          xGC/90:{" "}
                          <strong>{simRole.per90.xgc_p90.toFixed(2)}</strong>
                        </span>
                        <span>
                          xGI/90:{" "}
                          <strong>{sim.per90.xgi_p90.toFixed(2)}</strong>
                        </span>
                      </div>
                    ) : sim.position === "MID" && simRole && hasDef ? (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          xGI/90: <strong>{sim.per90.xgi_p90.toFixed(2)}</strong>
                        </span>
                        <span>
                          Tkl/90:{" "}
                          <strong>
                            {(simRole.per90.tackles_p90 ?? 0).toFixed(2)}
                          </strong>
                        </span>
                        <span>
                          Rec/90:{" "}
                          <strong>
                            {(simRole.per90.recoveries_p90 ?? 0).toFixed(2)}
                          </strong>
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-x-3 gap-y-1">
                        <span>
                          xGI/90: <strong>{sim.per90.xgi_p90.toFixed(2)}</strong>
                        </span>
                        <span>
                          xG/90: <strong>{sim.per90.xg_p90.toFixed(2)}</strong>
                        </span>
                        <span>
                          xA/90: <strong>{sim.per90.xa_p90.toFixed(2)}</strong>
                        </span>
                      </div>
                    )}
                    <Link
                      href={`/compare?a=${player.id}&b=${sim.id}`}
                      className="self-end font-semibold text-emerald-300 hover:text-emerald-200 sm:self-auto"
                    >
                      Compare →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}

export default function PlayerProfilePage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-400">
          Loading player profile...
        </div>
      }
    >
      <PlayerProfileContent />
    </Suspense>
  );
}