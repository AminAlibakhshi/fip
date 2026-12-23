import type { Metadata } from "next";
import Link from "next/link";
import { Analytics } from "@vercel/analytics/next";
import ThemeToggle from "@/components/ThemeToggle";
import SeasonSwitcher from "@/components/SeasonSwitcher";
import { SeasonProvider } from "@/components/SeasonContext";
import { WatchlistProvider } from "@/components/WatchlistContext";
import { WatchlistNavButton } from "@/components/WatchlistButton";
import FipLogo from "@/components/FipLogo";
import { DesktopNav, MobileNav } from "@/components/NavLinks";
import "./globals.css";

const SITE_URL = "https://fip-theta.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "FIP — Football Intelligence Platform",
    template: "%s | FIP",
  },
  description:
    "Premier League & FPL data-first scouting, live squad analyzer, Smart Chip Advisor, Mini-League Rival Spy, and 5-season player intelligence powered by FDL.",
  keywords: [
    "Premier League",
    "FPL",
    "Fantasy Premier League",
    "FPL Team Analyzer",
    "FPL Chip Advisor",
    "Mini-League Rival Spy",
    "Football Scouting",
    "xG",
    "Player Comparison",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: SITE_URL,
    siteName: "FIP — Football Intelligence Platform",
    title: "FIP — Premier League & FPL Intelligence Platform",
    description:
      "Audit your FPL squad with zero login, track live GW points, spy on mini-league rivals, and scout 2,900+ Premier League player-seasons.",
  },
  twitter: {
    card: "summary_large_image",
    title: "FIP — Premier League & FPL Intelligence Platform",
    description:
      "Zero-login FPL Team Analyzer, Live GW Points, Smart Chip Advisor, Mini-League Rival Spy, and 5-season Premier League scouting.",
  },
  robots: {
    index: true,
    follow: true,
  },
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
          <WatchlistProvider>
            <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.12),_transparent_70%)]" />

            <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#070b12]/85 backdrop-blur-xl">
              <div className="mx-auto max-w-6xl px-4 py-2.5 sm:py-3">
                {/* Top Bar */}
                <div className="flex items-center justify-between gap-2 sm:gap-3">
                  <div className="flex min-w-0 items-center gap-6">
                    <Link
                      href="/"
                      className="group flex shrink-0 items-center gap-2 sm:gap-2.5"
                    >
                      <FipLogo className="h-8 w-8 shrink-0 sm:h-9 sm:w-9 drop-shadow-[0_0_10px_rgba(16,185,129,0.22)] transition-transform duration-200 group-hover:scale-105" />
                      <div className="leading-none">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-base font-black tracking-tight text-white">
                            FIP
                          </span>
                          <span className="hidden text-xs font-semibold text-slate-400 sm:inline">
                            Football Intelligence
                          </span>
                        </div>
                        <span className="mt-0.5 hidden text-[10px] font-medium tracking-wide text-emerald-400/90 sm:block">
                          Data-First Scouting
                        </span>
                      </div>
                    </Link>

                    <DesktopNav />
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
                    <SeasonSwitcher />
                    <WatchlistNavButton />
                    <ThemeToggle />
                  </div>
                </div>

                <MobileNav />
              </div>
            </header>

            {children}
          </WatchlistProvider>
        </SeasonProvider>
        <Analytics />
      </body>
    </html>
  );
}
