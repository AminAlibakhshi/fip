export type ChipKey = "wildcard" | "freehit" | "bboost" | "3xc";

export interface ChipHistoryItem {
  name: string;
  event: number;
}

export interface ChipEvaluation {
  key: ChipKey;
  label: string;
  shortLabel: string;
  status: "available" | "used" | "blocked";
  usedGw: number | null;
  blockReason: string | null;
  score: number; // 0-100
  tier: "USE NOW" | "STRONG WINDOW" | "HOLD";
  headline: string;
  reason: string;
  ruleNote: string;
}

export interface ChipAdviceInput {
  targetGw: number;
  chipsUsed: ChipHistoryItem[];
  xiNext1Xp: number;
  xiNext3AvgXp: number;
  benchNext1Xp: number;
  benchFitCount: number;
  flaggedStartersCount: number;
  toughStartersCount: number;
  weakStartersCount: number;
  bestCaptain: {
    name: string;
    xp: number;
    status: string;
    fdr: number;
    isHome: boolean;
  } | null;
}

export interface ChipAdviceResult {
  half: 1 | 2;
  windowEndGw: number;
  gwsLeftInHalf: number;
  availableCount: number;
  useItOrLoseIt: boolean;
  mustBurnCount: number;
  urgencyBanner: string | null;
  chips: ChipEvaluation[];
  recommended: ChipEvaluation | null;
  verdictTier: "USE NOW" | "STRONG WINDOW" | "HOLD";
}

const CHIP_META: Record<
  ChipKey,
  { label: string; shortLabel: string; ruleNote: string }
> = {
  wildcard: {
    label: "Wildcard",
    shortLabel: "WC",
    ruleNote: "Permanent rebuild · Irreversible once confirmed · Keeps banked FTs",
  },
  freehit: {
    label: "Free Hit",
    shortLabel: "FH",
    ruleNote: "1-GW squad only (reverts next GW) · Irreversible · Keeps banked FTs",
  },
  bboost: {
    label: "Bench Boost",
    shortLabel: "BB",
    ruleNote: "All 15 players score · Can be cancelled before GW deadline",
  },
  "3xc": {
    label: "Triple Captain",
    shortLabel: "TC",
    ruleNote: "Captain scores 3× (+1× net gain) · Can be cancelled before deadline",
  },
};

function clampScore(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

function tierFromScore(score: number): "USE NOW" | "STRONG WINDOW" | "HOLD" {
  if (score >= 80) return "USE NOW";
  if (score >= 60) return "STRONG WINDOW";
  return "HOLD";
}

export function evaluateFplChips(input: ChipAdviceInput): ChipAdviceResult {
  const {
    targetGw,
    chipsUsed,
    xiNext1Xp,
    xiNext3AvgXp,
    benchNext1Xp,
    benchFitCount,
    flaggedStartersCount,
    toughStartersCount,
    weakStartersCount,
    bestCaptain,
  } = input;

  // 2026/27 Official FPL Rules:
  // Half 1: GW 1-19 (all unused chips expire at GW19 deadline)
  // Half 2: GW 20-38 (fresh set unlocks at GW20; no back-to-back Free Hit GW19->GW20)
  const half: 1 | 2 = targetGw <= 19 ? 1 : 2;
  const windowStartGw = half === 1 ? 1 : 20;
  const windowEndGw = half === 1 ? 19 : 38;
  const gwsLeftInHalf = Math.max(1, windowEndGw - targetGw + 1);
  const isEarlyHalf =
    (targetGw >= 1 && targetGw <= 4) || (targetGw >= 20 && targetGw <= 23);

  const usedInCurrentHalf = (key: ChipKey): number | null => {
    const found = chipsUsed.find(
      (c) =>
        c.name === key && c.event >= windowStartGw && c.event <= windowEndGw
    );
    return found ? found.event : null;
  };

  const usedFreeHitInGw19 = chipsUsed.some(
    (c) => c.name === "freehit" && c.event === 19
  );

  // Determine raw availability & official blocks
  const availability: Record<
    ChipKey,
    { status: "available" | "used" | "blocked"; usedGw: number | null; blockReason: string | null }
  > = {
    wildcard: { status: "available", usedGw: null, blockReason: null },
    freehit: { status: "available", usedGw: null, blockReason: null },
    bboost: { status: "available", usedGw: null, blockReason: null },
    "3xc": { status: "available", usedGw: null, blockReason: null },
  };

  (["wildcard", "freehit", "bboost", "3xc"] as ChipKey[]).forEach((key) => {
    const usedGw = usedInCurrentHalf(key);
    if (usedGw !== null) {
      availability[key] = { status: "used", usedGw, blockReason: null };
      return;
    }
    if (targetGw === 1 && (key === "wildcard" || key === "freehit")) {
      availability[key] = {
        status: "blocked",
        usedGw: null,
        blockReason: `${CHIP_META[key].label} cannot be played in GW 1.`,
      };
      return;
    }
    if (key === "freehit" && targetGw === 20 && usedFreeHitInGw19) {
      availability[key] = {
        status: "blocked",
        usedGw: null,
        blockReason: "Free Hit cannot be played in back-to-back Gameweeks (used in GW 19).",
      };
    }
  });

  const availableKeys = (["wildcard", "freehit", "bboost", "3xc"] as ChipKey[]).filter(
    (k) => availability[k].status === "available"
  );
  const availableCount = availableKeys.length;
  const useItOrLoseIt = availableCount > 0 && availableCount >= gwsLeftInHalf;
  const mustBurnCount = Math.max(0, availableCount - gwsLeftInHalf);

  const wcAvailable = availability.wildcard.status === "available";
  const bbAvailable = availability.bboost.status === "available";

  // 1. Score WILDCARD
  let wcScore = 0;
  let wcHeadline = "Hold Wildcard";
  let wcReason = "Your squad structure does not require a permanent overhaul yet.";
  if (wcAvailable) {
    let s = 18;
    s += Math.min(54, flaggedStartersCount * 18);
    s += Math.min(28, weakStartersCount * 7);
    if (xiNext3AvgXp < 46) s += 16;
    else if (xiNext3AvgXp < 51) s += 8;

    // Strategic WC -> BB setup when both are left and >= 2 GWs remain
    const setsUpBenchBoost = bbAvailable && benchFitCount <= 2 && gwsLeftInHalf >= 2;
    if (setsUpBenchBoost) s += 12;

    // Anti-harm guardrail: don't blow up a healthy, high-performing squad
    const squadIsHealthy =
      flaggedStartersCount <= 1 && weakStartersCount <= 2 && xiNext1Xp >= 52;
    if (squadIsHealthy && !useItOrLoseIt) {
      s = Math.min(s, 36);
    }

    if (isEarlyHalf && flaggedStartersCount < 4) s -= 18;
    if (useItOrLoseIt) {
      s += squadIsHealthy ? 16 : 26;
    }

    wcScore = clampScore(s);
    if (wcScore >= 80) {
      wcHeadline = `Activate Wildcard in GW ${targetGw}`;
      wcReason = setsUpBenchBoost
        ? `${flaggedStartersCount} flagged & ${weakStartersCount} weak starters (${xiNext1Xp.toFixed(1)} xP). Wildcarding now fixes your XI permanently and sets up a strong Bench Boost next week.`
        : useItOrLoseIt && squadIsHealthy
          ? `Only ${gwsLeftInHalf} GW${gwsLeftInHalf === 1 ? "" : "s"} left before GW ${windowEndGw} reset. Use Wildcard to lock in a high-upside squad for the next run (permanent change).`
          : `${flaggedStartersCount} flagged & ${weakStartersCount} low-projected starters (${xiNext1Xp.toFixed(1)} xP, 3-GW avg ${xiNext3AvgXp.toFixed(1)}). Permanent rebuild beats taking hits.`;
    } else if (wcScore >= 60) {
      wcHeadline = `Strong Wildcard window (GW ${targetGw})`;
      wcReason = `${flaggedStartersCount} flagged and ${weakStartersCount} weak starters (${xiNext3AvgXp.toFixed(1)} avg xP over 3 GWs). Worth considering if you want a full reset.`;
    }
  }

  // 2. Score FREE HIT
  let fhScore = 0;
  let fhHeadline = "Hold Free Hit";
  let fhReason = "Save Free Hit for a major Blank GW or 1-week injury/fixture spike.";
  if (availability.freehit.status === "available") {
    let s = 14;
    if (flaggedStartersCount >= 4) s += 42;
    else if (flaggedStartersCount >= 3) s += 30;
    else if (flaggedStartersCount >= 2) s += 16;

    if (toughStartersCount >= 5) s += 20;
    else if (toughStartersCount >= 4) s += 12;

    if (xiNext1Xp < 44) s += 20;
    else if (xiNext1Xp < 49) s += 10;

    // Anti-harm guardrail: If Wildcard is available & squad is structurally weak, Wildcard > Free Hit
    const structuralProblem = xiNext3AvgXp < 48 || flaggedStartersCount >= 3;
    if (wcAvailable && structuralProblem) {
      s -= 24;
    } else if (xiNext3AvgXp >= 50 && xiNext1Xp < 46) {
      // Classic 1-week dip on an otherwise good team!
      s += 22;
    }

    // If 4 chips remain for 3 GWs, Free Hit is the lowest-value chip to let expire
    if (mustBurnCount >= 1 && wcAvailable && bbAvailable) {
      s -= 18;
    } else if (useItOrLoseIt) {
      s += 22;
    }

    if (isEarlyHalf && flaggedStartersCount < 4) s -= 20;

    fhScore = clampScore(s);
    if (fhScore >= 80) {
      fhHeadline = `Play Free Hit in GW ${targetGw}`;
      fhReason = useItOrLoseIt
        ? `${gwsLeftInHalf} GW${gwsLeftInHalf === 1 ? "" : "s"} left before GW ${windowEndGw} reset. Attack GW ${targetGw} with a 1-week optimal XI without losing your core squad.`
        : `Short-term spike (${flaggedStartersCount} flagged, ${toughStartersCount} tough fixtures; ${xiNext1Xp.toFixed(1)} xP) while your 3-GW outlook (${xiNext3AvgXp.toFixed(1)}) is healthier.`;
    } else if (fhScore >= 60) {
      fhHeadline = `Free Hit option for GW ${targetGw}`;
      fhReason = `Your XI projects ${xiNext1Xp.toFixed(1)} xP with ${toughStartersCount} tough fixtures — Free Hit can patch this single week.`;
    }
  }

  // 3. Score BENCH BOOST
  let bbScore = 0;
  let bbHeadline = "Hold Bench Boost";
  let bbReason = "Wait until all 4 bench players are fit starters with good fixtures.";
  if (bbAvailable) {
    let s = 12;
    if (benchFitCount >= 4) {
      if (benchNext1Xp >= 16) s += 62;
      else if (benchNext1Xp >= 13.5) s += 48;
      else if (benchNext1Xp >= 11) s += 34;
      else s += 18;
    } else if (benchFitCount === 3) {
      if (benchNext1Xp >= 13) s += 38;
      else if (benchNext1Xp >= 10) s += 24;
      else s += 12;
    } else {
      // Anti-harm guardrail: 2+ non-playing/injured bench slots -> terrible BB week
      s += 6;
    }

    if (flaggedStartersCount === 0 && benchFitCount >= 3) s += 10;

    // Anti-harm: If WC is still available and bench is broken with >= 2 GWs left, WC FIRST then BB next GW!
    if (wcAvailable && benchFitCount <= 2 && gwsLeftInHalf >= 2) {
      s = Math.min(s, 28);
    } else if (benchFitCount <= 2 && !useItOrLoseIt) {
      s = Math.min(s, 25);
    }

    if (isEarlyHalf && !(benchFitCount === 4 && benchNext1Xp >= 17.5)) {
      s -= 16;
    }
    if (useItOrLoseIt && !(wcAvailable && benchFitCount <= 2 && gwsLeftInHalf >= 2)) {
      s += benchFitCount >= 3 ? 24 : 14;
    }

    bbScore = clampScore(s);
    if (bbScore >= 80) {
      bbHeadline = `Activate Bench Boost in GW ${targetGw}`;
      bbReason = `${benchFitCount}/4 fit bench starters projecting +${benchNext1Xp.toFixed(1)} extra xP${
        flaggedStartersCount === 0 ? " with 11/11 healthy starters (no autosub waste)." : "."
      }`;
    } else if (bbScore >= 60) {
      bbHeadline = `Bench Boost window (+${benchNext1Xp.toFixed(1)} xP)`;
      bbReason = `${benchFitCount}/4 bench players available for GW ${targetGw}. Solid return if you don't expect a stronger bench week before GW ${windowEndGw}.`;
    } else if (benchFitCount <= 2) {
      bbReason = `Only ${benchFitCount}/4 bench players are fit regular starters — activating Bench Boost now would waste the chip.`;
    }
  }

  // 4. Score TRIPLE CAPTAIN
  let tcScore = 0;
  let tcHeadline = "Hold Triple Captain";
  let tcReason = "Wait for an elite nailed captain with a high-ceiling fixture.";
  if (availability["3xc"].status === "available") {
    if (!bestCaptain || bestCaptain.status !== "a") {
      // Anti-harm: NEVER Triple Captain a flagged/injured player
      tcScore = 0;
      tcReason = "Top captain candidate is currently flagged/unavailable — do not Triple Captain.";
    } else {
      let s = 14;
      if (bestCaptain.xp >= 7.5) s += 60;
      else if (bestCaptain.xp >= 6.7) s += 48;
      else if (bestCaptain.xp >= 6.0) s += 38;
      else if (bestCaptain.xp >= 5.3) s += 24;
      else s += 10;

      if (bestCaptain.isHome && bestCaptain.fdr <= 2) s += 10;
      else if (bestCaptain.fdr <= 2) s += 5;

      if (isEarlyHalf && bestCaptain.xp < 7.8) s -= 18;

      if (useItOrLoseIt && bestCaptain.xp >= 5.0) {
        s += 26;
      }

      tcScore = clampScore(s);
      if (tcScore >= 80) {
        tcHeadline = `Triple Captain ${bestCaptain.name} in GW ${targetGw}`;
        tcReason = `Projected +${bestCaptain.xp.toFixed(1)} net extra xP (3× instead of 2×)${
          bestCaptain.isHome ? " at home" : " away"
        } (FDR ${bestCaptain.fdr})${useItOrLoseIt ? ` — use before GW ${windowEndGw} reset.` : "."}`;
      } else if (tcScore >= 60) {
        tcHeadline = `Triple Captain window: ${bestCaptain.name}`;
        tcReason = `Projects +${bestCaptain.xp.toFixed(1)} net extra xP in GW ${targetGw} (FDR ${bestCaptain.fdr}). Strong candidate before GW ${windowEndGw}.`;
      }
    }
  }

  const chips: ChipEvaluation[] = [
    {
      key: "wildcard",
      ...CHIP_META.wildcard,
      ...availability.wildcard,
      score: wcScore,
      tier: tierFromScore(wcScore),
      headline: wcHeadline,
      reason: wcReason,
    },
    {
      key: "bboost",
      ...CHIP_META.bboost,
      ...availability.bboost,
      score: bbScore,
      tier: tierFromScore(bbScore),
      headline: bbHeadline,
      reason: bbReason,
    },
    {
      key: "3xc",
      ...CHIP_META["3xc"],
      ...availability["3xc"],
      score: tcScore,
      tier: tierFromScore(tcScore),
      headline: tcHeadline,
      reason: tcReason,
    },
    {
      key: "freehit",
      ...CHIP_META.freehit,
      ...availability.freehit,
      score: fhScore,
      tier: tierFromScore(fhScore),
      headline: fhHeadline,
      reason: fhReason,
    },
  ];

  const rankedAvailable = chips
    .filter((c) => c.status === "available")
    .sort((a, b) => b.score - a.score);

  const topChip = rankedAvailable[0] ?? null;
  const recommended = topChip && topChip.score >= 60 ? topChip : null;
  const verdictTier = recommended ? recommended.tier : "HOLD";

  let urgencyBanner: string | null = null;
  if (mustBurnCount >= 1) {
    urgencyBanner = `Expiry Alert: You have ${availableCount} chips left for ${gwsLeftInHalf} GW${
      gwsLeftInHalf === 1 ? "" : "s"
    } before the GW ${windowEndGw} reset (1 chip per GW max — ${mustBurnCount} will expire). Prioritize Wildcard → Bench Boost → Triple Captain and let Free Hit expire unless hit by a 1-week crisis.`;
  } else if (useItOrLoseIt) {
    urgencyBanner = `Use-It-or-Lose-It Window: ${availableCount} chip${
      availableCount === 1 ? "" : "s"
    } left with ${gwsLeftInHalf} GW${
      gwsLeftInHalf === 1 ? "" : "s"
    } before the GW ${windowEndGw} reset. Play 1 chip each remaining Gameweek so none expire.`;
  }

  return {
    half,
    windowEndGw,
    gwsLeftInHalf,
    availableCount,
    useItOrLoseIt,
    mustBurnCount,
    urgencyBanner,
    chips,
    recommended,
    verdictTier,
  };
}