"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useSeason } from "@/components/SeasonContext";
import PlayerAvatar from "@/components/PlayerAvatar";
import { getClubAccent } from "@/components/clubTheme";
import { clubSlug, type Player } from "@/lib/seasonData";

type Position = Player["position"];

function getName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function ClubDetailContent() {
  const params = useParams<{ slug: string }>();
  const { seasonMeta, data } = useSeason();
  const roleMap = data.roleMetrics;

  const squad = useMemo(
    () => data.players.filter((p) => clubSlug(p.team) === params.slug),
    [data.players, params.slug]
  );

  if (squad.length === 0) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-16 text-center text-slate-300">
        <h1 className="text-2xl font-bold text-white">
          Club Not Found in PL {seasonMeta.label}
        </h1>
        <Link
          href="/clubs"
          className="mt-6 inline-block rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 hover:bg-emerald-400"
        >
          ← Back to Clubs
        </Link>
      </main>
    );
  }

  const teamName = squad[0].team;
  const accent = getClubAccent(teamName);

  const totalGoals = squad.reduce((s, p) => s + p.goals, 0);
  const totalAssists = squad.reduce((s, p) => s + p.assists, 0);
  const totalXg = squad.reduce((s, p) => s + p.xg, 0);
  const finishingDiff = totalGoals - totalXg;

  let weightedAgeSum = 0;
  let ageMinutes = 0;
  for (const p of squad) {
    if (p.age !== null && p.minutes > 0) {
      weightedAgeSum += p.age * p.minutes;
      ageMinutes += p.minutes;
    }
  }
  const avgAge = ageMinutes > 0 ? weightedAgeSum / ageMinutes : 0;

  const topScorer = [...squad].sort((a, b) => b.goals - a.goals)[0];
  const topCreator = [...squad].sort((a, b) => b.xa - a.xa)[0];
  const ironMan = [...squad].sort((a, b) => b.minutes - a.minutes)[0];

  const eligibleOutfield = squad.filter(
    (p) => p.minutes >= 600 && p.position !== "GK"
  );
  const topDefCon = seasonMeta.hasDefensiveStats
    ? [...eligibleOutfield].sort(
        (a, b) =>
          (roleMap[String(b.id)]?.per90.defcon_p90 ?? 0) -
          (roleMap[String(a.id)]?.per90.defcon_p90 ?? 0)
      )[0]
    : null;

  const defPool = squad.filter(
    (p) => p.position === "DEF" || p.position === "GK"
  );
  const topCleanSheets = [...defPool].sort(
    (a, b) =>
      (roleMap[String(b.id)]?.clean_sheets ?? 0) -
      (roleMap[String(a.id)]?.clean_sheets ?? 0)
  )[0];

  const leaders = [
    {
      title: "Top Scorer",
      player: topScorer,
      stat: `${topScorer.goals} G (${topScorer.xg.toFixed(1)} xG)`,
    },
    {
      title: "Top Creator (xA)",
      player: topCreator,
      stat: `${topCreator.xa.toFixed(2)} xA · ${topCreator.assists} A`,
    },
    {
      title: "Most Minutes",
      player: ironMan,
      stat: `${ironMan.minutes.toLocaleString("en-US")} mins`,
    },
    ...(topDefCon
      ? [
          {
            title: "Top DefCon / 90",
            player: topDefCon,
            stat: `${(roleMap[String(topDefCon.id)]?.per90.defcon_p90 ?? 0).toFixed(2)} / 90`,
          },
        ]
      : topCleanSheets
        ? [
            {
              title: "Most Clean Sheets",
              player: topCleanSheets,
              stat: `${roleMap[String(topCleanSheets.id)]?.clean_sheets ?? 0} CS`,
            },
          ]
        : []),
  ];

  const groups: { pos: Position; label: string }[] = [
    { pos: "GK", label: "Goalkeepers" },
    { pos: "DEF", label: "Defenders" },
    { pos: "MID", label: "Midfielders" },
    { pos: "FWD", label: "Forwards" },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
      <div className="mb-5">
        <Link
          href="/clubs"
          className="text-xs font-medium text-slate-400 transition hover:text-white"
        >
          ← Back to All Clubs
        </Link>
      </div>

      {/* Club Hero */}
      <section
        className={`rounded-3xl border border-white/[0.08] bg-gradient-to-br ${accent.gradient} p-5 sm:p-8`}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`rounded-md border px-2.5 py-0.5 text-xs font-bold ${accent.badge}`}
          >
            Premier League {seasonMeta.label}
          </span>
          <span className="text-xs text-slate-300">
            {squad.length} active players
          </span>
        </div>

        <h1 className="mt-2.5 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          {teamName}
        </h1>

        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
          {[
            { label: "Total Goals", val: totalGoals },
            { label: "Total xG", val: totalXg.toFixed(1) },
            {
              label: "Finishing (G-xG)",
              val: `${finishingDiff >= 0 ? "+" : ""}${finishingDiff.toFixed(1)}`,
            },
            { label: "Total Assists", val: totalAssists },
            { label: "Weighted Avg Age", val: `${avgAge.toFixed(1)}y` },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-white/[0.08] bg-slate-950/60 p-3 text-center backdrop-blur sm:p-3.5"
            >
              <div className="text-[10px] uppercase tracking-wider text-slate-400 sm:text-[11px]">
                {kpi.label}
              </div>
              <div className="mt-1 text-xl font-extrabold text-white sm:text-2xl">
                {kpi.val}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Squad Leaders */}
      <section className="mt-6">
        <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Squad Leaders
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {leaders.map((item) => (
            <Link
              key={item.title}
              href={`/players/${item.player.id}`}
              className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-slate-900/60 p-4 transition hover:border-emerald-500/40"
            >
              <PlayerAvatar
                id={item.player.id}
                name={getName(item.player)}
                team={teamName}
                size="sm"
              />
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-400">
                  {item.title}
                </div>
                <div className="truncate text-sm font-bold text-white">
                  {getName(item.player)}
                </div>
                <div className="text-xs text-slate-400">{item.stat}</div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Positional Squad Depth */}
      <div className="mt-8 space-y-6">
        {groups.map(({ pos, label }) => {
          const players = squad
            .filter((p) => p.position === pos)
            .sort((a, b) => b.minutes - a.minutes);
          if (players.length === 0) return null;

          return (
            <section
              key={pos}
              className="rounded-3xl border border-white/[0.08] bg-slate-900/50 p-4 sm:p-5"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-base font-bold text-white">
                  {label}{" "}
                  <span className="text-xs font-normal text-slate-400">
                    ({players.length})
                  </span>
                </h2>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {players.map((p) => {
                  const role = roleMap[String(p.id)];
                  return (
                    <div
                      key={p.id}
                      className="flex flex-col gap-3 rounded-2xl border border-white/[0.06] bg-slate-950/70 p-3.5 transition hover:border-emerald-500/35 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <Link
                        href={`/players/${p.id}`}
                        className="flex min-w-0 flex-1 items-center gap-3"
                      >
                        <PlayerAvatar
                          id={p.id}
                          name={getName(p)}
                          team={teamName}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-white hover:text-emerald-300">
                            {getName(p)}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Age {p.age ?? "N/A"} · {p.minutes.toLocaleString("en-US")}m
                          </div>
                        </div>
                      </Link>

                      <div className="flex shrink-0 items-center justify-between gap-3 border-t border-white/[0.05] pt-2.5 text-xs sm:border-t-0 sm:pt-0">
                        {pos === "GK" && role ? (
                          <span className="text-slate-300">
                            CS <strong>{role.clean_sheets}</strong> · Saves{" "}
                            <strong>{role.saves}</strong>
                          </span>
                        ) : pos === "DEF" &&
                          role &&
                          seasonMeta.hasDefensiveStats ? (
                          <span className="text-slate-300">
                            DefCon{" "}
                            <strong className="text-emerald-300">
                              {(role.per90.defcon_p90 ?? 0).toFixed(2)}
                            </strong>{" "}
                            · CBI{" "}
                            <strong>
                              {(role.per90.cbi_p90 ?? 0).toFixed(1)}
                            </strong>
                          </span>
                        ) : pos === "DEF" && role ? (
                          <span className="text-slate-300">
                            CS <strong>{role.clean_sheets}</strong> · xGC/90{" "}
                            <strong>{role.per90.xgc_p90.toFixed(2)}</strong>
                          </span>
                        ) : (
                          <span className="text-slate-300">
                            <strong>
                              {p.goals}G / {p.assists}A
                            </strong>{" "}
                            · xGI/90{" "}
                            <strong className="text-emerald-300">
                              {p.per90.xgi_p90.toFixed(2)}
                            </strong>
                          </span>
                        )}

                        <Link
                          href={`/compare?a=${p.id}`}
                          className="rounded-lg border border-white/10 bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:border-emerald-500/40"
                        >
                          Compare
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </main>
  );
}

export default function ClubDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-4 py-12 text-sm text-slate-400">
          Loading club profile...
        </div>
      }
    >
      <ClubDetailContent />
    </Suspense>
  );
}