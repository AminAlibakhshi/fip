"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useWatchlist } from "@/components/WatchlistContext";
import type { SeasonId } from "@/lib/seasonData";

function BookmarkIcon({ filled }: { filled: boolean }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z" />
    </svg>
  );
}

export function WatchlistButton({
  id,
  season,
  variant = "icon",
  className = "",
}: {
  id: number;
  season: SeasonId;
  variant?: "icon" | "pill";
  className?: string;
}) {
  const { isSaved, toggleSave } = useWatchlist();
  const saved = isSaved(id, season);

  if (variant === "pill") {
    return (
      <button
        type="button"
        onClick={() => toggleSave(id, season)}
        aria-pressed={saved}
        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
          saved
            ? "border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
            : "border-white/10 bg-white/[0.04] text-slate-200 hover:border-emerald-500/40 hover:text-white"
        } ${className}`}
      >
        <BookmarkIcon filled={saved} />
        <span>{saved ? "Saved" : "Watchlist"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={() => toggleSave(id, season)}
      aria-label={saved ? "Remove from watchlist" : "Save to watchlist"}
      aria-pressed={saved}
      title={saved ? "Saved in Watchlist" : "Save to Watchlist"}
      className={`flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg border transition active:scale-95 ${
        saved
          ? "border-amber-500/50 bg-amber-500/20 text-amber-300"
          : "border-white/10 bg-slate-950/70 text-slate-400 hover:border-emerald-500/40 hover:text-white"
      } ${className}`}
    >
      <BookmarkIcon filled={saved} />
    </button>
  );
}

function WatchlistNavButtonInner({ pathname }: { pathname: string | null }) {
  const { count } = useWatchlist();
  const active = pathname === "/watchlist";

  return (
    <Link
      href="/watchlist"
      aria-label="Open Scouting Watchlist"
      aria-current={active ? "page" : undefined}
      className={`relative flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
        active
          ? "border-emerald-500/45 bg-emerald-500/15 text-emerald-300"
          : "border-white/10 bg-white/[0.04] text-slate-300 hover:border-emerald-500/40 hover:text-white"
      }`}
    >
      <BookmarkIcon filled={count > 0 || active} />
      <span className="hidden sm:inline">Watchlist</span>
      {count > 0 && (
        <span className="rounded-full bg-emerald-500 px-1.5 py-0.2 text-[10px] font-black leading-tight text-slate-950 tabular-nums">
          {count}
        </span>
      )}
    </Link>
  );
}

function WatchlistNavWithPath() {
  const pathname = usePathname();
  return <WatchlistNavButtonInner pathname={pathname} />;
}

export function WatchlistNavButton() {
  return (
    <Suspense fallback={<WatchlistNavButtonInner pathname={null} />}>
      <WatchlistNavWithPath />
    </Suspense>
  );
}