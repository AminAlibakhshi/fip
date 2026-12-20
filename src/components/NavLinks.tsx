"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV_ITEMS = [
  { href: "/", label: "Explore", mobileLabel: "Explore" },
  { href: "/clubs", label: "Clubs", mobileLabel: "Clubs" },
  { href: "/compare", label: "Compare", mobileLabel: "Compare" },
  { href: "/scout", label: "Smart Scout", mobileLabel: "Scout" },
  { href: "/fpl", label: "FPL Hub", mobileLabel: "FPL" },
  { href: "/guide", label: "Guide", mobileLabel: "Guide" },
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
      {NAV_ITEMS.map((item) => {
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
  return (
    <nav className="mt-2 grid grid-cols-6 gap-1 border-t border-white/[0.06] pt-2 text-center text-[10px] font-semibold tracking-tight sm:text-xs md:hidden">
      {NAV_ITEMS.map((item) => {
        const active = isRouteActive(pathname, item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`truncate rounded-lg border px-0.5 py-1.5 transition ${
              active
                ? "border-emerald-500/45 bg-emerald-500/20 font-bold text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.15)]"
                : "border-transparent bg-white/[0.04] text-slate-300 hover:bg-white/[0.08] hover:text-white"
            }`}
          >
            {item.mobileLabel}
          </Link>
        );
      })}
    </nav>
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