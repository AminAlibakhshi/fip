export interface ClubAccent {
  gradient: string;
  ring: string;
  badge: string;
  hex: string;
}

const DEFAULT_ACCENT: ClubAccent = {
  gradient: "from-emerald-500/25 via-slate-900 to-slate-950",
  ring: "ring-emerald-500/35",
  badge: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  hex: "#10b981",
};

const CLUB_MAP: Record<string, ClubAccent> = {
  Liverpool: {
    gradient: "from-red-600/30 via-slate-900 to-slate-950",
    ring: "ring-red-500/40",
    badge: "border-red-500/30 bg-red-500/15 text-red-300",
    hex: "#ef4444",
  },
  Arsenal: {
    gradient: "from-rose-600/30 via-slate-900 to-slate-950",
    ring: "ring-rose-500/40",
    badge: "border-rose-500/30 bg-rose-500/15 text-rose-300",
    hex: "#f43f5e",
  },
  "Man City": {
    gradient: "from-sky-400/30 via-slate-900 to-slate-950",
    ring: "ring-sky-400/40",
    badge: "border-sky-400/30 bg-sky-400/15 text-sky-300",
    hex: "#38bdf8",
  },
  Chelsea: {
    gradient: "from-blue-600/30 via-slate-900 to-slate-950",
    ring: "ring-blue-500/40",
    badge: "border-blue-500/30 bg-blue-500/15 text-blue-300",
    hex: "#3b82f6",
  },
  "Man Utd": {
    gradient: "from-red-700/30 via-slate-900 to-slate-950",
    ring: "ring-red-600/40",
    badge: "border-red-600/30 bg-red-600/15 text-red-300",
    hex: "#dc2626",
  },
  Newcastle: {
    gradient: "from-slate-400/25 via-slate-900 to-slate-950",
    ring: "ring-slate-400/40",
    badge: "border-slate-400/30 bg-slate-400/15 text-slate-200",
    hex: "#cbd5e1",
  },
  "Aston Villa": {
    gradient: "from-fuchsia-700/30 via-slate-900 to-slate-950",
    ring: "ring-fuchsia-500/40",
    badge: "border-fuchsia-500/30 bg-fuchsia-500/15 text-fuchsia-300",
    hex: "#c026d3",
  },
  Spurs: {
    gradient: "from-indigo-400/25 via-slate-900 to-slate-950",
    ring: "ring-indigo-400/40",
    badge: "border-indigo-400/30 bg-indigo-400/15 text-indigo-200",
    hex: "#818cf8",
  },
  Brighton: {
    gradient: "from-blue-500/25 via-slate-900 to-slate-950",
    ring: "ring-blue-400/40",
    badge: "border-blue-400/30 bg-blue-400/15 text-blue-300",
    hex: "#60a5fa",
  },
  Brentford: {
    gradient: "from-red-500/25 via-slate-900 to-slate-950",
    ring: "ring-red-400/40",
    badge: "border-red-400/30 bg-red-400/15 text-red-300",
    hex: "#f87171",
  },
  "Crystal Palace": {
    gradient: "from-indigo-600/30 via-slate-900 to-slate-950",
    ring: "ring-indigo-500/40",
    badge: "border-indigo-500/30 bg-indigo-500/15 text-indigo-300",
    hex: "#6366f1",
  },
  "Nott'm Forest": {
    gradient: "from-rose-600/25 via-slate-900 to-slate-950",
    ring: "ring-rose-500/40",
    badge: "border-rose-500/30 bg-rose-500/15 text-rose-300",
    hex: "#e11d48",
  },
  Bournemouth: {
    gradient: "from-red-600/25 via-slate-900 to-slate-950",
    ring: "ring-red-500/35",
    badge: "border-red-500/30 bg-red-500/15 text-red-300",
    hex: "#ef4444",
  },
  Fulham: {
    gradient: "from-zinc-400/20 via-slate-900 to-slate-950",
    ring: "ring-zinc-400/35",
    badge: "border-zinc-400/30 bg-zinc-400/15 text-zinc-200",
    hex: "#d4d4d8",
  },
  "West Ham": {
    gradient: "from-pink-700/30 via-slate-900 to-slate-950",
    ring: "ring-pink-500/40",
    badge: "border-pink-500/30 bg-pink-500/15 text-pink-300",
    hex: "#db2777",
  },
  Everton: {
    gradient: "from-blue-600/30 via-slate-900 to-slate-950",
    ring: "ring-blue-500/40",
    badge: "border-blue-500/30 bg-blue-500/15 text-blue-300",
    hex: "#2563eb",
  },
  Wolves: {
    gradient: "from-amber-500/30 via-slate-900 to-slate-950",
    ring: "ring-amber-400/45",
    badge: "border-amber-400/30 bg-amber-400/15 text-amber-300",
    hex: "#f59e0b",
  },
  Leicester: {
    gradient: "from-blue-500/30 via-slate-900 to-slate-950",
    ring: "ring-blue-400/40",
    badge: "border-blue-400/30 bg-blue-400/15 text-blue-300",
    hex: "#3b82f6",
  },
  Ipswich: {
    gradient: "from-sky-600/30 via-slate-900 to-slate-950",
    ring: "ring-sky-500/40",
    badge: "border-sky-500/30 bg-sky-500/15 text-sky-300",
    hex: "#0284c7",
  },
  Southampton: {
    gradient: "from-red-500/25 via-slate-900 to-slate-950",
    ring: "ring-red-400/40",
    badge: "border-red-400/30 bg-red-400/15 text-red-300",
    hex: "#ef4444",
  },
  Burnley: {
    gradient: "from-fuchsia-800/30 via-slate-900 to-slate-950",
    ring: "ring-fuchsia-500/40",
    badge: "border-fuchsia-500/30 bg-fuchsia-500/15 text-fuchsia-300",
    hex: "#6c1d45",
  },
  Leeds: {
    gradient: "from-amber-400/25 via-slate-900 to-slate-950",
    ring: "ring-amber-400/40",
    badge: "border-amber-400/30 bg-amber-400/15 text-amber-300",
    hex: "#ffcd00",
  },
  Sunderland: {
    gradient: "from-red-600/30 via-slate-900 to-slate-950",
    ring: "ring-red-500/40",
    badge: "border-red-500/30 bg-red-500/15 text-red-300",
    hex: "#eb172b",
  },
};

export function getClubAccent(team: string): ClubAccent {
  return CLUB_MAP[team] ?? DEFAULT_ACCENT;
}