import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "FPL Hub — Live Team Analyzer, Chip Advisor & Rival Spy",
  description:
    "Import your FPL squad with zero login. Track Live GW Points, audit captaincy & bench upgrades, evaluate 2026/27 chips, spy on mini-league rivals, and plan transfers with Fixture Swing.",
  openGraph: {
    title: "FPL Hub — Live Team Analyzer, Chip Advisor & Rival Spy | FIP",
    description:
      "Zero-login FPL Team Analyzer with Live GW Points, Smart Chip Advisor, Mini-League Rival Spy, Optimal XI, and 5-GW Fixture Swing Matrix.",
    url: "https://fip-theta.vercel.app/fpl",
  },
  twitter: {
    card: "summary_large_image",
    title: "FPL Hub — Live Team Analyzer, Chip Advisor & Rival Spy | FIP",
    description:
      "Zero-login FPL Team Analyzer with Live GW Points, Smart Chip Advisor, Mini-League Rival Spy, and 5-GW Fixture Swing Matrix.",
  },
};

export default function FplLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}