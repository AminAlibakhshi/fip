import type { Metadata } from "next";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
import SeasonSwitcher from "@/components/SeasonSwitcher";
import { SeasonProvider } from "@/components/SeasonContext";
import FipLogo from "@/components/FipLogo";
import "./globals.css";

export const metadata: Metadata = {
  title: "FIP — Football Intelligence Platform",
  description:
    "Data-first football scouting, player profiles, club intelligence, and comparison powered by FDL.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen overflow-x-hidden bg-[#070b12] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <SeasonProvider>
          <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.12),_transparent_70%)]" />

          <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#070b12]/85 backdrop-blur-xl">
            <div className="mx-auto max-w-6xl px-4 py-3">
              {/* Top Bar */}
              <div className="flex items-center justify-between gap-2.5 sm:gap-3">
                <div className="flex items-center gap-6 min-w-0">
                  <Link href="/" className="group flex items-center gap-2.5 shrink-0">
                    <FipLogo className="h-9 w-9 shrink-0 drop-shadow-[0_0_10px_rgba(16,185,129,0.22)] transition-transform duration-200 group-hover:scale-105" />
                    <div className="leading-none">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-base font-black tracking-tight text-white">
                          FIP
                        </span>
                        <span className="hidden text-xs font-semibold text-slate-400 sm:inline">
                          Football Intelligence
                        </span>
                      </div>
                      <span className="hidden text-[10px] font-medium tracking-wide text-emerald-400/90 sm:block mt-0.5">
                        Data-First Scouting
                      </span>
                    </div>
                  </Link>

                  {/* Desktop Nav */}
                  <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
                    <Link
                      href="/"
                      className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                    >
                      Explore
                    </Link>
                    <Link
                      href="/clubs"
                      className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                    >
                      Clubs
                    </Link>
                    <Link
                      href="/compare"
                      className="rounded-lg px-3 py-1.5 text-slate-300 transition hover:bg-white/[0.06] hover:text-white"
                    >
                      Compare
                    </Link>
                    <Link
                      href="/scout"
                      className="rounded-lg px-3 py-1.5 text-emerald-300 transition hover:bg-emerald-500/10 hover:text-emerald-200"
                    >
                      AI Scout
                    </Link>
                    <Link
                      href="/guide"
                      className="rounded-lg px-3 py-1.5 text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                    >
                      Guide
                    </Link>
                  </nav>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <SeasonSwitcher />
                  <ThemeToggle />
                  <div className="hidden items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1 text-[11px] text-slate-400 lg:flex">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    FDL Engine v0.3
                  </div>
                </div>
              </div>

              {/* Mobile Nav Bar (5-column compact bar) */}
              <nav className="mt-2.5 grid grid-cols-5 gap-1 border-t border-white/[0.06] pt-2.5 text-center text-[11px] font-semibold sm:text-xs md:hidden">
                <Link
                  href="/"
                  className="rounded-lg bg-white/[0.04] py-2 text-slate-200 transition hover:bg-white/[0.08]"
                >
                  Explore
                </Link>
                <Link
                  href="/clubs"
                  className="rounded-lg bg-white/[0.04] py-2 text-slate-200 transition hover:bg-white/[0.08]"
                >
                  Clubs
                </Link>
                <Link
                  href="/compare"
                  className="rounded-lg bg-white/[0.04] py-2 text-slate-200 transition hover:bg-white/[0.08]"
                >
                  Compare
                </Link>
                <Link
                  href="/scout"
                  className="rounded-lg bg-emerald-500/15 py-2 text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  Scout
                </Link>
                <Link
                  href="/guide"
                  className="rounded-lg bg-white/[0.04] py-2 text-slate-300 transition hover:bg-white/[0.08]"
                >
                  Guide
                </Link>
              </nav>
            </div>
          </header>

          {children}
        </SeasonProvider>
      </body>
    </html>
  );
}