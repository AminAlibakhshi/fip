"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import rawPlayers from "@/data/players_pl_2425.json";
import PlayerAvatar from "@/components/PlayerAvatar";
import { getClubAccent } from "@/components/clubTheme";

interface PlayerRecord {
  id: number;
  name?: string;
  web_name?: string;
  team: string;
  position: "GK" | "DEF" | "MID" | "FWD";
  age: number | null;
  minutes: number;
  goals: number;
  assists: number;
  xg: number;
  xa: number;
  xgi: number;
  per90: {
    xgi_p90: number;
  };
}

type ClubSort = "goals" | "xg" | "youngest" | "xgi_star";

const PLAYERS: PlayerRecord[] = Array.isArray(rawPlayers)
  ? (rawPlayers as PlayerRecord[])
  : ((rawPlayers as { players?: PlayerRecord[] }).players ?? []);

function getName(p: PlayerRecord): string {
  return p.name || p.web_name || `Player #${p.id}`;
}

function toClubSlug(team: string): string {
  return team
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function ClubsPage() {
  const [sortBy, setSortBy] = useState<ClubSort>("goals");

  const clubs = useMemo(() => {
    const map = new Map<string, PlayerRecord[]>();
    for (const p of PLAYERS) {
      const list = map.get(p.team) ?? [];
      list.push(p);
      map.set(p.team, list);
    }

    const summaries = Array.from(map.entries()).map(([team, squad]) => {
      const totalGoals = squad.reduce((s, p) => s + p.goals, 0);
      const totalAssists = squad.reduce((s, p) => s + p.assists, 0);
      const totalXg = squad.reduce((s, p) => s + p.xg, 0);
      const totalXa = squad.reduce((s, p) => s + p.xa, 0);

      // Minutes-weighted average age (reflects actual XI age, not bench)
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
        slug: toClubSlug(team),
        squadSize: squad.length,
        totalGoals,
        totalAssists,
        totalXg,
        totalXa,
        avgAge,
        topStar,
      };
    });

    return summaries.sort((a, b) => {
      switch (sortBy) {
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
  }, [sortBy]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8">
      <section className="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Premier League 2024/25 · 20 Clubs
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Club & Squad Intelligence
          </h1>
          <p className="mt-2 max-w-xl text-sm text-slate-400">
            Explore squad output, expected goals, minutes-weighted average age,
            and full positional depth for all 20 Premier League clubs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as ClubSort)}
            className="rounded-xl border border-white/10 bg-slate-900/90 px-4 py-2.5 text-sm text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="goals">Sort: Total Goals</option>
            <option value="xg">Sort: Total xG</option>
            <option value="youngest">Sort: Youngest Squad (Avg Age)</option>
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
                  className={`rounded-lg border px-2.5 py-1 text-xs font-bold ${accent.badge}`}
                >
                  Avg {club.avgAge.toFixed(1)}y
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