"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const DESKTOP_NAV_ITEMS = [
  { href: "/", label: "Explore" },
  { href: "/fpl", label: "FPL Hub" },
  { href: "/compare", label: "Compare" },
  { href: "/scout", label: "Smart Scout" },
  { href: "/clubs", label: "Clubs" },
  { href: "/guide", label: "Guide" },
];

const MOBILE_PRIMARY_ITEMS = [
  { href: "/", label: "Explore" },
  { href: "/fpl", label: "FPL" },
  { href: "/compare", label: "Compare" },
  { href: "/scout", label: "Scout" },
];

const MOBILE_MORE_ITEMS = [
  { href: "/clubs", label: "Clubs" },
  { href: "/guide", label: "Guide & Methodology" },
];

function isRouteActive(pathname: string | null, href: string): boolean {
  if (!pathname) return false;
  if (href === "/") {
    return pathname === "/" || pathname.startsWith("/players");
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}

function DesktopNavList({ pathname }: { pathname: string | null }) {
  return (
    <nav className="hidden items-center gap-1 text-sm font-medium md:flex">
      {DESKTOP_NAV_ITEMS.map((item) => {
        const active = isRouteActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-lg border px-2.5 py-1.5 transition ${
              active
                ? "border-emerald-500/40 bg-emerald-500/15 font-semibold text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.12)]"
                : "border-transparent text-slate-300 hover:bg-white/[0.06] hover:text-white"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

function MobileNavList({ pathname }: { pathname: string | null }) {
  const [moreOpen, setMoreOpen] = useState(false);

  const isMoreActive = MOBILE_MORE_ITEMS.some((item) =>
    isRouteActive(pathname, item.href)
  );

  useEffect(() => {
    setMoreOpen(false);
  }, [pathname]);

  return (
    <div className="md:hidden">
      <nav className="mt-2 grid grid-cols-5 gap-1.5 border-t border-white/[0.06] pt-2 text-center text-[11px] font-semibold">
        {MOBILE_PRIMARY_ITEMS.map((item) => {
          const active = isRouteActive(pathname, item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={`rounded-lg border py-1.5 transition ${
                active
                  ? "border-emerald-500/45 bg-emerald-500/20 font-bold text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.15)]"
                  : "border-transparent bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white"
              }`}
            >
              {item.label}
            </Link>
          );
        })}

        <button
          type="button"
          onClick={() => setMoreOpen((v) => !v)}
          aria-expanded={moreOpen}
          className={`inline-flex cursor-pointer items-center justify-center gap-0.5 rounded-lg border py-1.5 transition ${
            isMoreActive || moreOpen
              ? "border-emerald-500/45 bg-emerald-500/20 font-bold text-emerald-300"
              : "border-transparent bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white"
          }`}
        >
          <span>More</span>
          <svg
            className={`h-3 w-3 transition-transform ${moreOpen ? "rotate-180" : ""}`}
            viewBox="0 0 20 20"
            fill="currentColor"
            aria-hidden="true"
          >
            <path
              fillRule="evenodd"
              d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
              clipRule="evenodd"
            />
          </svg>
        </button>
      </nav>

      {moreOpen && (
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 rounded-xl border border-white/[0.08] bg-slate-900/95 p-1.5 text-center text-xs font-semibold shadow-lg">
          {MOBILE_MORE_ITEMS.map((item) => {
            const active = isRouteActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMoreOpen(false)}
                className={`rounded-lg border py-2 transition ${
                  active
                    ? "border-emerald-500/45 bg-emerald-500/20 font-bold text-emerald-300"
                    : "border-transparent bg-white/[0.03] text-slate-300 hover:bg-white/[0.08] hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

function DesktopNavInner() {
  const pathname = usePathname();
  return <DesktopNavList pathname={pathname} />;
}

function MobileNavInner() {
  const pathname = usePathname();
  return <MobileNavList pathname={pathname} />;
}

export function DesktopNav() {
  return (
    <Suspense fallback={<DesktopNavList pathname={null} />}>
      <DesktopNavInner />
    </Suspense>
  );
}

export function MobileNav() {
  return (
    <Suspense fallback={<MobileNavList pathname={null} />}>
      <MobileNavInner />
    </Suspense>
  );
}