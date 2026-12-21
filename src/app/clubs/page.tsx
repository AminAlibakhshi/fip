"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useSeason } from "@/components/SeasonContext";
import InlineSeasonBar from "@/components/InlineSeasonBar";
import PlayerAvatar from "@/components/PlayerAvatar";
import { getClubAccent } from "@/components/clubTheme";
import { clubSlug, type Player } from "@/lib/seasonData";

type ClubSort = "goals" | "xg" | "youngest" | "xgi_star";

function getName(p: Player): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

export default function ClubsPage() {
  const { seasonMeta, data } = useSeason();
  const [sortBy, setSortBy] = useState<ClubSort>("goals");

  const hasAgeData = useMemo(
    () => data.players.some((p) => p.age !== null),
    [data.players]
  );

  const effectiveSort: ClubSort =
    sortBy === "youngest" && !hasAgeData ? "goals" : sortBy;

  const clubs = useMemo(() => {
    const map = new Map<string, Player[]>();
    for (const p of data.players) {
      const list = map.get(p.team) ?? [];
      list.push(p);
      map.set(p.team, list);
    }

    const summaries = Array.from(map.entries()).map(([team, squad]) => {
      const totalGoals = squad.reduce((s, p) => s + p.goals, 0);
      const totalAssists = squad.reduce((s, p) => s + p.assists, 0);
      const totalXg = squad.reduce((s, p) => s + p.xg, 0);
      const totalXa = squad.reduce((s, p) => s + p.xa, 0);
      const xgDiff = totalGoals - totalXg;

      let weightedAgeSum = 0;
      let ageMinutes = 0;
      for (const p of squad) {
        if (p.age !== null && p.minutes > 0) {
          weightedAgeSum += p.age * p.minutes;
          ageMinutes += p.minutes;
        }
      }
      const avgAge = ageMinutes > 0 ? weightedAgeSum / ageMinutes : 0;

      const eligible = squad.filter((p) => p.minutes >= 600);
      const starPool = eligible.length > 0 ? eligible : squad;
      const topStar = [...starPool].sort(
        (a, b) => b.per90.xgi_p90 - a.per90.xgi_p90
      )[0];

      return {
        team,
        slug: clubSlug(team),
        squadSize: squad.length,
        totalGoals,
        totalAssists,
        totalXg,
        totalXa,
        xgDiff,
        avgAge,
        topStar,
      };
    });

    return summaries.sort((a, b) => {
      switch (effectiveSort) {
        case "goals":
          return b.totalGoals - a.totalGoals;
        case "xg":
          return b.totalXg - a.totalXg;
        case "youngest":
          return a.avgAge - b.avgAge;
        case "xgi_star":
          return (
            (b.topStar?.per90.xgi_p90 ?? 0) - (a.topStar?.per90.xgi_p90 ?? 0)
          );
      }
    });
  }, [data.players, effectiveSort]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <section className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Premier League {seasonMeta.label} · {clubs.length} Clubs
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Club &amp; Squad Intelligence
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            {hasAgeData
              ? `Explore squad output, expected goals, minutes-weighted average age, and full positional depth for all ${clubs.length} Premier League clubs.`
              : `Explore squad output, expected goals, finishing vs xG, and full positional depth for all ${clubs.length} Premier League clubs.`}
          </p>
          <InlineSeasonBar label="Club Season" />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={effectiveSort}
            onChange={(e) => setSortBy(e.target.value as ClubSort)}
            className="rounded-xl border border-white/10 bg-slate-900/90 px-4 py-2.5 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="goals">Sort: Total Goals</option>
            <option value="xg">Sort: Total xG</option>
            {hasAgeData && (
              <option value="youngest">Sort: Youngest Squad (Avg Age)</option>
            )}
            <option value="xgi_star">Sort: Top Star xGI / 90</option>
          </select>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {clubs.map((club, idx) => {
          const accent = getClubAccent(club.team);
          return (
            <Link
              key={club.team}
              href={`/clubs/${club.slug}`}
              className={`group relative overflow-hidden rounded-3xl border border-white/[0.08] bg-gradient-to-br ${accent.gradient} p-5 transition duration-200 hover:-translate-y-0.5 hover:border-emerald-500/40`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="text-[11px] font-semibold text-slate-400">
                    #{idx + 1} · {club.squadSize} active players
                  </span>
                  <h2 className="mt-1 text-xl font-extrabold text-white transition group-hover:text-emerald-300">
                    {club.team}
                  </h2>
                </div>
                <span
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold tabular-nums ${accent.badge}`}
                >
                  {club.avgAge > 0
                    ? `Avg ${club.avgAge.toFixed(1)}y`
                    : `vs xG ${club.xgDiff >= 0 ? "+" : ""}${club.xgDiff.toFixed(1)}`}
                </span>
              </div>

              {/* Club KPI strip */}
              <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl border border-white/[0.06] bg-slate-950/65 p-3 text-center">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Goals
                  </div>
                  <div className="mt-0.5 text-base font-extrabold text-white">
                    {club.totalGoals}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Total xG
                  </div>
                  <div className="mt-0.5 text-base font-extrabold text-emerald-300">
                    {club.totalXg.toFixed(1)}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Assists
                  </div>
                  <div className="mt-0.5 text-base font-bold text-slate-200">
                    {club.totalAssists}
                  </div>
                </div>
              </div>

              {/* Club Top Star */}
              {club.topStar && (
                <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.07] pt-3.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <PlayerAvatar
                      id={club.topStar.id}
                      name={getName(club.topStar)}
                      team={club.team}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-[10px] uppercase tracking-wider text-slate-400">
                        Top xGI/90 Star
                      </div>
                      <div className="truncate text-sm font-bold text-white">
                        {getName(club.topStar)}
                      </div>
                    </div>
                  </div>
                  <span className="shrink-0 text-xs font-bold text-emerald-300">
                    {club.topStar.per90.xgi_p90.toFixed(2)}
                  </span>
                </div>
              )}
            </Link>
          );
        })}
      </section>
    </main>
  );
}