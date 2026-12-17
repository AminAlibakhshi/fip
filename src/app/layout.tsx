import type { Metadata } from "next";
import Link from "next/link";
import ThemeToggle from "@/components/ThemeToggle";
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
      <body className="min-h-screen bg-[#070b12] text-slate-100 antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        <div className="pointer-events-none fixed inset-x-0 top-0 -z-10 h-80 bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.12),_transparent_70%)]" />

        <header className="sticky top-0 z-50 border-b border-white/[0.07] bg-[#070b12]/80 backdrop-blur-xl">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5">
            <div className="flex items-center gap-7">
              <Link href="/" className="group flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 text-xs font-black tracking-tighter text-slate-950 shadow-lg shadow-emerald-500/20">
                  FIP
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-base font-bold tracking-tight text-white">
                    Football Intelligence
                  </span>
                  <span className="hidden rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300 sm:inline-block">
                    PL 24/25
                  </span>
                </div>
              </Link>

              <nav className="flex items-center gap-1 text-sm font-medium">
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
              </nav>
            </div>

            <div className="flex items-center gap-2.5">
              <ThemeToggle />
              <div className="hidden items-center gap-2 rounded-full border border-white/[0.07] bg-white/[0.03] px-3 py-1 text-[11px] text-slate-400 md:flex">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                FDL Engine v0.2
              </div>
            </div>
          </div>
        </header>

        {children}
      </body>
    </html>
  );
}