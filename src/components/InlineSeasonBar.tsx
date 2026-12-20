"use client";

import { useSeason } from "@/components/SeasonContext";
import { ALL_SEASONS, SEASONS } from "@/lib/seasonData";

export default function InlineSeasonBar({
  label = "Season",
}: {
  label?: string;
}) {
  const { season, setSeason } = useSeason();

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {label}:
      </span>
      <div
        className="inline-flex flex-wrap items-center rounded-xl border border-white/[0.08] bg-slate-900/70 p-0.5 text-xs"
        role="group"
        aria-label="Switch Premier League season"
      >
        {ALL_SEASONS.map((id) => {
          const meta = SEASONS[id];
          const active = season === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSeason(id)}
              className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1 font-semibold transition ${
                active
                  ? "border border-emerald-500/45 bg-emerald-500/20 text-emerald-300"
                  : "border border-transparent text-slate-400 hover:text-white"
              }`}
            >
              {meta.isLive && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse"
                  aria-hidden="true"
                />
              )}
              {meta.shortLabel}
            </button>
          );
        })}
      </div>
    </div>
  );
}