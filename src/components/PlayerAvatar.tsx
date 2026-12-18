"use client";

import { useEffect, useState } from "react";
import { useSeason } from "@/components/SeasonContext";
import { getSeasonData, type SeasonId } from "@/lib/seasonData";
import { getClubAccent } from "./clubTheme";

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ""}${parts[parts.length - 1][0] ?? ""}`.toUpperCase();
}

function getPhotoCandidates(
  photoMap: Record<string, unknown>,
  id: number
): string[] {
  const rawUrl = photoMap[String(id)];
  if (typeof rawUrl !== "string" || !rawUrl) return [];

  const match = rawUrl.match(/p(\d+)\.png$/);
  if (!match) return [rawUrl];

  const code = match[1];
  return [
    `https://resources.premierleague.com/premierleague25/photos/players/110x140/${code}.png`,
    `https://resources.premierleague.com/premierleague/photos/players/250x250/p${code}.png`,
    `https://resources.premierleague.com/premierleague/photos/players/110x140/p${code}.png`,
  ];
}

export default function PlayerAvatar({
  id,
  name,
  team,
  size = "md",
  seasonOverride,
}: {
  id: number;
  name: string;
  team: string;
  size?: "sm" | "md" | "lg";
  seasonOverride?: SeasonId;
}) {
  const { season: activeSeason, data: activeData } = useSeason();
  const season = seasonOverride ?? activeSeason;
  const dataset = seasonOverride ? getSeasonData(seasonOverride) : activeData;

  const candidates = getPhotoCandidates(dataset.photos, id);
  const [attempt, setAttempt] = useState(0);
  const accent = getClubAccent(team);

  useEffect(() => {
    setAttempt(0);
  }, [id, season]);

  const currentSrc = attempt < candidates.length ? candidates[attempt] : null;

  const sizeClass =
    size === "lg"
      ? "h-28 w-28 rounded-2xl text-2xl"
      : size === "md"
        ? "h-16 w-16 rounded-xl text-base"
        : "h-12 w-12 rounded-xl text-xs";

  return (
    <div
      className={`relative shrink-0 overflow-hidden bg-gradient-to-b ${accent.gradient} ring-1 ${accent.ring} flex items-end justify-center ${sizeClass}`}
    >
      {currentSrc ? (
        <img
          src={currentSrc}
          alt={name}
          loading="lazy"
          onError={() => setAttempt((prev) => prev + 1)}
          className="h-full w-full object-cover object-top"
        />
      ) : (
        <span className="m-auto font-bold tracking-wider text-slate-200">
          {getInitials(name)}
        </span>
      )}
    </div>
  );
}