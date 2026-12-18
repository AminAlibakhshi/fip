import Link from "next/link";
import FipLogo from "@/components/FipLogo";

const WORKFLOWS = [
  {
    step: "01",
    title: "Explore Players",
    href: "/",
    cta: "Open Explore →",
    desc: "Filter 500+ Premier League players by club, position, and role-aware per-90 metrics. Smart position locking prevents misleading cross-role sorts.",
  },
  {
    step: "02",
    title: "Player Profiles & Similarity",
    href: "/",
    cta: "Browse Profiles →",
    desc: "Inspect role-specific KPIs, 5-axis positional percentile radars, and FDL Similar Players ranked by statistical profile match.",
  },
  {
    step: "03",
    title: "Cross-Season Compare",
    href: "/compare",
    cta: "Open Compare →",
    desc: "Overlay any two compatible players within the same season or across 24/25 vs 25/26 — ideal for tracking progression or scouting replacements.",
  },
  {
    step: "04",
    title: "Club & Squad Intelligence",
    href: "/clubs",
    cta: "Open Clubs →",
    desc: "Analyze all 20 clubs with minutes-weighted average age, finishing vs xG, squad leaders, and full positional depth.",
  },
];

const METRICS = [
  {
    term: "Per-90 (/90)",
    tag: "Normalization",
    desc: "Scales raw totals to every 90 minutes played so rotation players and 38-match starters can be compared fairly.",
  },
  {
    term: "xG, xA & xGI",
    tag: "Attacking",
    desc: "Expected Goals, Expected Assists, and Expected Goal Involvement (xG + xA) measuring underlying chance quality.",
  },
  {
    term: "Goals Prevented",
    tag: "Goalkeepers",
    desc: "xG Conceded minus actual Goals Conceded. Positive values mean the keeper saved more than an average shot-stopper.",
  },
  {
    term: "DefCon / 90",
    tag: "PL 25/26",
    desc: "Combined Defensive Contributions per 90 (tackles, recoveries, clearances, blocks, and interceptions).",
  },
  {
    term: "CBI / 90",
    tag: "PL 25/26",
    desc: "Clearances, Blocks, and Interceptions per 90 — highlights positioning-first defenders who read danger early.",
  },
  {
    term: "BPS / 90",
    tag: "All Roles",
    desc: "Bonus Points System per 90: a broad match-impact index combining passing, chance creation, defending, and discipline.",
  },
];

const METHODOLOGY = [
  {
    title: "Why the 600-Minute Floor?",
    desc: "Percentiles, radars, and similarity scores require at least 600 minutes played. Without a minimum floor, a 20-minute cameo with one goal would distort rankings at 4.50 G/90.",
  },
  {
    title: "Positional Percentiles (0–100)",
    desc: "Every player is ranked strictly against peers in the same position and season. Defensive conceded stats (xGC/90 and GC/90) are inverted so the outer edge of a radar always means better.",
  },
  {
    title: "FDL Similarity Engine",
    desc: "Computes within-position Z-score RMS distance across normalized per-90 rates (including Tackles, Recoveries, and CBI in 25/26) to surface genuine tactical matches.",
  },
];

export default function GuidePage() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-6 sm:py-8 space-y-8">
      {/* Hero */}
      <section className="rounded-3xl border border-white/[0.08] bg-gradient-to-br from-emerald-500/15 via-slate-900/80 to-slate-950 p-6 sm:p-8">
        <div className="flex items-center gap-3">
          <FipLogo className="h-11 w-11 shrink-0" />
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
              Guide &amp; Methodology
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              How FIP Works
            </h1>
          </div>
        </div>

        <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
          <strong className="text-white">
            FIP (Football Intelligence Platform)
          </strong>{" "}
          is a data-first football scouting and analysis platform powered by{" "}
          <strong className="text-emerald-300">FDL (Football Data Lab)</strong>.
          Every percentile, radar axis, and similarity score is computed
          deterministically from official Premier League{" "}
          <strong className="text-white">2024/25</strong> and{" "}
          <strong className="text-white">2025/26</strong> match data — no
          black-box ratings or fabricated stats.
        </p>

        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href="/"
            className="rounded-xl bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-emerald-400"
          >
            Start Exploring →
          </Link>
          <Link
            href="/compare"
            className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2 text-xs font-semibold text-slate-200 transition hover:border-emerald-500/40 hover:bg-white/[0.08]"
          >
            Try Cross-Season Compare
          </Link>
        </div>
      </section>

      {/* 4 Core Workflows */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white">Core Tools</h2>
          <p className="text-xs text-slate-400">
            Find → Inspect → Compare → Evaluate Squads
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {WORKFLOWS.map((w) => (
            <div
              key={w.step}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-slate-900/60 p-5"
            >
              <div>
                <span className="text-[11px] font-bold tracking-widest text-emerald-400">
                  STEP {w.step}
                </span>
                <h3 className="mt-1 text-base font-bold text-white">
                  {w.title}
                </h3>
                <p className="mt-2 text-xs leading-relaxed text-slate-400 sm:text-sm">
                  {w.desc}
                </p>
              </div>
              <div className="mt-4">
                <Link
                  href={w.href}
                  className="text-xs font-semibold text-emerald-300 transition hover:text-emerald-200"
                >
                  {w.cta}
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Metric Glossary */}
      <section className="rounded-3xl border border-white/[0.08] bg-slate-900/50 p-5 sm:p-6">
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white">Key Metrics Glossary</h2>
          <p className="text-xs text-slate-400">
            Quick reference for the main stats shown across cards, radars, and
            comparisons
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {METRICS.map((m) => (
            <div
              key={m.term}
              className="rounded-2xl border border-white/[0.06] bg-slate-950/70 p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-white">{m.term}</h3>
                <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  {m.tag}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {m.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* FDL Methodology */}
      <section>
        <div className="mb-4">
          <h2 className="text-lg font-bold text-white">
            FDL Engine Methodology
          </h2>
          <p className="text-xs text-slate-400">
            How FIP keeps rankings fair, role-aware, and transparent
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {METHODOLOGY.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-white/[0.08] bg-slate-900/60 p-5"
            >
              <h3 className="text-sm font-bold text-white">{item.title}</h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}