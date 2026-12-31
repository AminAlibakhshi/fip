"use client";

import { useEffect, useMemo, useState } from "react";
import type {
  FplMarketResponse,
  MarketPlayerItem,
  SetPieceTaker,
} from "@/app/api/fpl/market/route";

function fmtCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

function fmtPriceDelta(delta: number): string {
  if (delta > 0) return `+£${delta.toFixed(1)}m`;
  if (delta < 0) return `-£${Math.abs(delta).toFixed(1)}m`;
  return "£0.0m";
}

function posBadgeClass(pos: "GK" | "DEF" | "MID" | "FWD"): string {
  if (pos === "GK") return "bg-amber-500/15 text-amber-400 border-amber-500/30";
  if (pos === "DEF") return "bg-sky-500/15 text-sky-400 border-sky-500/30";
  if (pos === "MID") return "bg-emerald-500/15 text-emerald-400 border-emerald-500/30";
  return "bg-rose-500/15 text-rose-400 border-rose-500/30";
}

function injuryBadge(status: string, chance: number | null) {
  if (status === "s") {
    return {
      label: "SUSP",
      cls: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    };
  }
  if (chance === 75) {
    return {
      label: "75%",
      cls: "bg-amber-500/15 text-amber-400 border-amber-500/30",
    };
  }
  if (chance === 50) {
    return {
      label: "50%",
      cls: "bg-orange-500/15 text-orange-400 border-orange-500/30",
    };
  }
  if (chance === 25) {
    return {
      label: "25%",
      cls: "bg-rose-500/15 text-rose-400 border-rose-500/30",
    };
  }
  return {
    label: "OUT",
    cls: "bg-rose-500/20 text-rose-400 border-rose-500/40",
  };
}

function PlayerRow({
  item,
  rightPrimary,
  rightPrimaryClass,
  rightSecondary,
}: {
  item: MarketPlayerItem;
  rightPrimary: string;
  rightPrimaryClass: string;
  rightSecondary: string;
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2">
      <div className="min-w-0 flex items-center gap-2">
        <span
          className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold tracking-wide ${posBadgeClass(
            item.position
          )}`}
        >
          {item.position}
        </span>
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold text-slate-100">
            {item.name}
          </div>
          <div className="text-[11px] text-slate-400">
            {item.teamShort} · £{item.price.toFixed(1)}m · {item.ownership.toFixed(1)}% TSB
          </div>
        </div>
      </div>
      <div className="shrink-0 text-right">
        <div className={`text-sm font-bold tabular-nums ${rightPrimaryClass}`}>
          {rightPrimary}
        </div>
        <div className="text-[11px] text-slate-400 tabular-nums">
          {rightSecondary}
        </div>
      </div>
    </div>
  );
}

function TakerPills({ takers }: { takers: SetPieceTaker[] }) {
  if (takers.length === 0) {
    return <span className="text-xs text-slate-500">—</span>;
  }
  return (
    <div className="flex flex-wrap gap-1.5">
      {takers.map((t) => (
        <span
          key={`${t.id}-${t.order}`}
          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs ${
            t.order === 1
              ? "border-emerald-500/35 bg-emerald-500/10 font-semibold text-slate-100"
              : "border-slate-800 bg-slate-950/60 text-slate-400"
          }`}
        >
          <span className="text-[10px] font-bold text-emerald-400">
            #{t.order}
          </span>
          {t.name}
        </span>
      ))}
    </div>
  );
}

export default function FplMarketPanel() {
  const [data, setData] = useState<FplMarketResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [priceScope, setPriceScope] = useState<"gw" | "season">("gw");
  const [clubQuery, setClubQuery] = useState("");

  const loadMarket = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/fpl/market");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as FplMarketResponse;
      setData(json);
    } catch {
      setError("Could not load live FPL market data right now.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMarket();
  }, []);

  const filteredClubs = useMemo(() => {
    if (!data) return [];
    const q = clubQuery.trim().toLowerCase();
    if (!q) return data.setPiecesByClub;
    return data.setPiecesByClub.filter(
      (c) =>
        c.teamName.toLowerCase().includes(q) ||
        c.teamShort.toLowerCase().includes(q) ||
        c.penalties.some((p) => p.name.toLowerCase().includes(q)) ||
        c.corners.some((p) => p.name.toLowerCase().includes(q)) ||
        c.freekicks.some((p) => p.name.toLowerCase().includes(q))
    );
  }, [data, clubQuery]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
          <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60" />
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-center">
        <p className="text-sm font-medium text-rose-400">
          {error ?? "No market data available."}
        </p>
        <button
          type="button"
          onClick={loadMarket}
          className="mt-3 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 hover:bg-slate-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const pulse = data.communityPulse;
  const risers = priceScope === "gw" ? data.risersGw : data.risersSeason;
  const fallers = priceScope === "gw" ? data.fallersGw : data.fallersSeason;

  return (
    <div className="space-y-6">
      {/* 1. Community Pulse Strip */}
      {pulse && (
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                GW {pulse.gw} Community Pulse
              </h2>
              <p className="text-xs text-slate-400">
                Live official FPL manager trends &amp; chip usage
              </p>
            </div>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-400">
              GW Avg: {pulse.averageScore} pts
              {pulse.highestScore ? ` · High: ${pulse.highestScore}` : ""}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Most Captained
              </div>
              <div className="mt-1 truncate text-sm font-bold text-slate-100">
                {pulse.mostCaptained
                  ? `${pulse.mostCaptained.name} (${pulse.mostCaptained.teamShort})`
                  : "—"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Most Transferred In
              </div>
              <div className="mt-1 truncate text-sm font-bold text-emerald-400">
                {pulse.mostTransferredIn
                  ? `${pulse.mostTransferredIn.name} (+${fmtCount(
                      pulse.mostTransferredIn.transfersIn
                    )})`
                  : "—"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Most Owned
              </div>
              <div className="mt-1 truncate text-sm font-bold text-slate-100">
                {pulse.mostSelected
                  ? `${pulse.mostSelected.name} (${pulse.mostSelected.ownership.toFixed(1)}%)`
                  : "—"}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800/80 bg-slate-950/50 p-3">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                King of GW {pulse.gw}
              </div>
              <div className="mt-1 truncate text-sm font-bold text-amber-400">
                {pulse.topPlayer
                  ? `${pulse.topPlayer.name} (${pulse.topPlayer.points} pts)`
                  : "—"}
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-800/70 pt-3 text-xs">
            <span className="font-semibold text-slate-400">
              GW {pulse.gw} Chips Played:
            </span>
            <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-slate-200">
              Wildcard: <strong>{fmtCount(pulse.chipPlays.wildcard)}</strong>
            </span>
            <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-slate-200">
              Free Hit: <strong>{fmtCount(pulse.chipPlays.freehit)}</strong>
            </span>
            <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-slate-200">
              Triple Captain:{" "}
              <strong>{fmtCount(pulse.chipPlays.tripleCaptain)}</strong>
            </span>
            <span className="rounded-lg border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-slate-200">
              Bench Boost: <strong>{fmtCount(pulse.chipPlays.bboost)}</strong>
            </span>
          </div>
        </section>
      )}

      {/* 2. Price Risers & Fallers */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Price Risers &amp; Fallers
            </h2>
            <p className="text-xs text-slate-400">
              Track official FPL price movements for GW {data.nextGw} and full
              season
            </p>
          </div>
          <div className="inline-flex rounded-xl border border-slate-800 bg-slate-950/70 p-1">
            <button
              type="button"
              onClick={() => setPriceScope("gw")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                priceScope === "gw"
                  ? "bg-emerald-500/20 text-emerald-400"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              This GW
            </button>
            <button
              type="button"
              onClick={() => setPriceScope("season")}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                priceScope === "season"
                  ? "bg-emerald-500/20 text-emerald-400"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Season Total
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                Top Risers
              </h3>
              <span className="text-[11px] text-slate-400">
                {priceScope === "gw" ? "GW change" : "Since GW 1"}
              </span>
            </div>
            <div className="space-y-2">
              {risers.length === 0 ? (
                <p className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-4 text-xs text-slate-400">
                  No price rises recorded yet in this Gameweek window.
                </p>
              ) : (
                risers.map((p) => (
                  <PlayerRow
                    key={`rise-${p.id}`}
                    item={p}
                    rightPrimary={fmtPriceDelta(
                      priceScope === "gw"
                        ? p.costChangeEvent
                        : p.costChangeStart
                    )}
                    rightPrimaryClass="text-emerald-400"
                    rightSecondary={`+${fmtCount(p.transfersInEvent)} in`}
                  />
                ))
              )}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-400">
                Top Fallers
              </h3>
              <span className="text-[11px] text-slate-400">
                {priceScope === "gw" ? "GW change" : "Since GW 1"}
              </span>
            </div>
            <div className="space-y-2">
              {fallers.length === 0 ? (
                <p className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-4 text-xs text-slate-400">
                  No price drops recorded yet in this Gameweek window.
                </p>
              ) : (
                fallers.map((p) => (
                  <PlayerRow
                    key={`fall-${p.id}`}
                    item={p}
                    rightPrimary={fmtPriceDelta(
                      priceScope === "gw"
                        ? p.costChangeEvent
                        : p.costChangeStart
                    )}
                    rightPrimaryClass="text-rose-400"
                    rightSecondary={`-${fmtCount(p.transfersOutEvent)} out`}
                  />
                ))
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Transfer Momentum */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
        <div className="mb-4">
          <h2 className="text-base font-bold text-slate-100">
            GW {data.nextGw} Transfer Momentum
          </h2>
          <p className="text-xs text-slate-400">
            Heavy transfer volume is the strongest early signal of upcoming
            price changes
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-emerald-400">
              Most Transferred In
            </h3>
            <div className="space-y-2">
              {data.mostTransferredIn.map((p) => (
                <PlayerRow
                  key={`trin-${p.id}`}
                  item={p}
                  rightPrimary={`+${fmtCount(p.transfersInEvent)}`}
                  rightPrimaryClass="text-emerald-400"
                  rightSecondary={`Form ${p.form.toFixed(1)}`}
                />
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wider text-rose-400">
              Most Transferred Out
            </h3>
            <div className="space-y-2">
              {data.mostTransferredOut.map((p) => (
                <PlayerRow
                  key={`trout-${p.id}`}
                  item={p}
                  rightPrimary={`-${fmtCount(p.transfersOutEvent)}`}
                  rightPrimaryClass="text-rose-400"
                  rightSecondary={`Form ${p.form.toFixed(1)}`}
                />
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Injury & Suspension Watch */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Suspension Watch
              </h2>
              <p className="text-xs text-slate-400">
                {data.suspensionRule.active
                  ? `1 yellow card from a ban (${data.suspensionRule.banThreshold} YC before GW ${data.suspensionRule.cutoffGw})`
                  : "Yellow-card accumulation cutoff has passed for this window"}
              </p>
            </div>
            {data.suspensionRule.active && (
              <span className="rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-400">
                On {data.suspensionRule.warningCount} YC
              </span>
            )}
          </div>

          <div className="space-y-2">
            {data.suspensionWatch.length === 0 ? (
              <p className="rounded-xl border border-slate-800/80 bg-slate-950/40 p-4 text-xs text-slate-400">
                No active players currently sitting one yellow card away from a
                suspension.
              </p>
            ) : (
              data.suspensionWatch.map((p) => (
                <PlayerRow
                  key={`susp-${p.id}`}
                  item={p}
                  rightPrimary={`${p.yellowCards} YC`}
                  rightPrimaryClass="text-amber-400"
                  rightSecondary={`${p.totalPoints} pts`}
                />
              ))
            )}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
          <div className="mb-3">
            <h2 className="text-base font-bold text-slate-100">
              Key Injuries &amp; Doubts
            </h2>
            <p className="text-xs text-slate-400">
              Highest-owned flagged players with official FPL availability news
            </p>
          </div>

          <div className="space-y-2">
            {data.injuryWatch.map((p) => {
              const badge = injuryBadge(p.status, p.chanceOfPlaying);
              return (
                <div
                  key={`inj-${p.id}`}
                  className="rounded-xl border border-slate-800/80 bg-slate-950/50 px-3 py-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0 flex items-center gap-2">
                      <span
                        className={`shrink-0 rounded-md border px-1.5 py-0.5 text-[10px] font-bold ${posBadgeClass(
                          p.position
                        )}`}
                      >
                        {p.position}
                      </span>
                      <span className="truncate text-sm font-semibold text-slate-100">
                        {p.name}
                      </span>
                      <span className="text-xs text-slate-400">
                        {p.teamShort} · {p.ownership.toFixed(1)}%
                      </span>
                    </div>
                    <span
                      className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-bold ${badge.cls}`}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {p.news}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* 5. Set-Piece Takers by Club */}
      <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 sm:p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-100">
              Set-Piece Takers by Club
            </h2>
            <p className="text-xs text-slate-400">
              Official FPL priority order for Penalties, Corners &amp; Direct
              Free Kicks
            </p>
          </div>
          <input
            type="text"
            value={clubQuery}
            onChange={(e) => setClubQuery(e.target.value)}
            placeholder="Filter club or player..."
            className="w-full rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/50 focus:outline-none sm:w-56"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3 font-semibold">Club</th>
                <th className="py-2 px-3 font-semibold">Penalties (PEN)</th>
                <th className="py-2 px-3 font-semibold">Corners (COR)</th>
                <th className="py-2 pl-3 font-semibold">Direct FK</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredClubs.map((club) => (
                <tr key={club.teamId} className="hover:bg-slate-950/40">
                  <td className="py-2.5 pr-3 font-semibold text-slate-100 whitespace-nowrap">
                    {club.teamName}{" "}
                    <span className="text-[11px] font-normal text-slate-400">
                      ({club.teamShort})
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <TakerPills takers={club.penalties} />
                  </td>
                  <td className="py-2.5 px-3">
                    <TakerPills takers={club.corners} />
                  </td>
                  <td className="py-2.5 pl-3">
                    <TakerPills takers={club.freekicks} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}