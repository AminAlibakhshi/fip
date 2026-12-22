export interface CardKpi {
  label: string;
  val: string | number;
}

export interface CardPercentileRow {
  label: string;
  value: string;
  pct: number | null;
}

export interface PlayerCardPayload {
  name: string;
  team: string;
  position: string;
  seasonLabel: string;
  age: number | null;
  minutes: number;
  accentHex: string;
  kpis: CardKpi[];
  percentiles: CardPercentileRow[];
  fplSummary?: string;
  fileSlug: string;
}

export interface CompareMetricRow {
  label: string;
  valA: string;
  valB: string;
  numA: number;
  numB: number;
  lowerIsBetter?: boolean;
}

export interface CompareCardPayload {
  nameA: string;
  metaA: string;
  nameB: string;
  metaB: string;
  rows: CompareMetricRow[];
  fileSlug: string;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function tierColor(pct: number): { bar: string; text: string; label: string } {
  if (pct >= 80) return { bar: "#34d399", text: "#6ee7b7", label: "Elite" };
  if (pct >= 55) return { bar: "#38bdf8", text: "#7dd3fc", label: "Strong" };
  if (pct >= 30) return { bar: "#fbbf24", text: "#fde68a", label: "Avg" };
  return { bar: "#fb7185", text: "#fda4af", label: "Low" };
}

function ordinal(n: number): string {
  const v = Math.round(n);
  const mod100 = v % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${v}th`;
  switch (v % 10) {
    case 1:
      return `${v}st`;
    case 2:
      return `${v}nd`;
    case 3:
      return `${v}rd`;
    default:
      return `${v}th`;
  }
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FP";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function triggerDownload(canvas: HTMLCanvasElement, filename: string) {
  const url = canvas.toDataURL("image/png");
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 3 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

export function downloadPlayerCardPng(payload: PlayerCardPayload): void {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Base dark gradient background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#020617");
  bg.addColorStop(0.55, "#0f172a");
  bg.addColorStop(1, "#020617");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle club accent radial glow (top-left)
  const accentGlow = ctx.createRadialGradient(180, 120, 10, 180, 120, 420);
  accentGlow.addColorStop(0, `${payload.accentHex}38`);
  accentGlow.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = accentGlow;
  ctx.fillRect(0, 0, W, H);

  // Subtle emerald glow (bottom-right)
  const emGlow = ctx.createRadialGradient(1040, 560, 10, 1040, 560, 360);
  emGlow.addColorStop(0, "rgba(16, 185, 129, 0.16)");
  emGlow.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = emGlow;
  ctx.fillRect(0, 0, W, H);

  // Outer card frame
  drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Header Bar
  drawRoundedRect(ctx, 52, 46, 54, 30, 8);
  ctx.fillStyle = "#10b981";
  ctx.fill();
  ctx.fillStyle = "#020617";
  ctx.font = "900 16px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FIP", 79, 67);

  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("FOOTBALL INTELLIGENCE PLATFORM · SCOUTING CARD", 118, 66);

  // Season Pill (top-right)
  const seasonText = `PL ${payload.seasonLabel}`;
  ctx.font = "800 14px system-ui, -apple-system, sans-serif";
  const seasonW = ctx.measureText(seasonText).width + 28;
  drawRoundedRect(ctx, W - 52 - seasonW, 46, seasonW, 30, 9);
  ctx.fillStyle = "rgba(16, 185, 129, 0.15)";
  ctx.fill();
  ctx.strokeStyle = "rgba(16, 185, 129, 0.4)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = "#6ee7b7";
  ctx.textAlign = "center";
  ctx.fillText(seasonText, W - 52 - seasonW / 2, 66);

  // Player Monogram Crest
  const crestX = 52;
  const crestY = 102;
  drawRoundedRect(ctx, crestX, crestY, 84, 84, 22);
  ctx.fillStyle = `${payload.accentHex}26`;
  ctx.fill();
  ctx.strokeStyle = payload.accentHex;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 30px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText(getInitials(payload.name), crestX + 42, crestY + 53);

  // Player Name & Metadata
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 42px system-ui, -apple-system, sans-serif";
  const displayName = fitText(ctx, payload.name, 760);
  ctx.fillText(displayName, 156, 142);

  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 17px system-ui, -apple-system, sans-serif";
  const metaLine = `${payload.position}  ·  ${payload.team}  ·  Age ${payload.age ?? "N/A"}  ·  ${payload.minutes.toLocaleString("en-US")} mins`;
  ctx.fillText(metaLine, 156, 174);

  if (payload.fplSummary) {
    ctx.fillStyle = "#6ee7b7";
    ctx.font = "700 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(payload.fplSummary, 156, 198);
  }

  // KPI Strip (up to 6 boxes)
  const kpis = payload.kpis.slice(0, 6);
  const kpiTop = 224;
  const kpiGap = 14;
  const totalKpiW = W - 104;
  const boxW = (totalKpiW - kpiGap * (kpis.length - 1)) / Math.max(1, kpis.length);
  const boxH = 84;

  kpis.forEach((kpi, i) => {
    const bx = 52 + i * (boxW + kpiGap);
    drawRoundedRect(ctx, bx, kpiTop, boxW, boxH, 16);
    ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.09)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = "center";
    ctx.fillStyle = "#94a3b8";
    ctx.font = "700 11px system-ui, -apple-system, sans-serif";
    ctx.fillText(kpi.label.toUpperCase(), bx + boxW / 2, kpiTop + 28);

    ctx.fillStyle = "#ffffff";
    ctx.font = "900 28px system-ui, -apple-system, sans-serif";
    ctx.fillText(String(kpi.val), bx + boxW / 2, kpiTop + 64);
  });

  // Percentiles Section (2-column grid, up to 6 bars)
  const pctTop = 334;
  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "800 12px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    `POSITIONAL PERCENTILES VS PL ${payload.seasonLabel} ${payload.position}S (600+ MINS)`,
    52,
    pctTop
  );

  const rows = payload.percentiles.slice(0, 6);
  if (rows.length === 0 || rows.every((r) => r.pct === null)) {
    drawRoundedRect(ctx, 52, pctTop + 18, W - 104, 120, 16);
    ctx.fillStyle = "rgba(15, 23, 42, 0.7)";
    ctx.fill();
    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 16px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(
      `Positional percentiles require at least 600 minutes played (${payload.minutes} mins recorded).`,
      W / 2,
      pctTop + 84
    );
  } else {
    const colGap = 44;
    const colW = (W - 104 - colGap) / 2;
    const rowH = 74;

    rows.forEach((row, idx) => {
      const col = idx % 2;
      const rIdx = Math.floor(idx / 2);
      const x = 52 + col * (colW + colGap);
      const y = pctTop + 26 + rIdx * rowH;
      const pct = row.pct ?? 0;
      const t = tierColor(pct);

      ctx.textAlign = "left";
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "700 16px system-ui, -apple-system, sans-serif";
      ctx.fillText(row.label, x, y + 14);

      ctx.textAlign = "right";
      ctx.fillStyle = "#ffffff";
      ctx.font = "800 16px system-ui, -apple-system, sans-serif";
      const valText =
        row.pct !== null
          ? `${row.value}   (${ordinal(pct)} · ${t.label})`
          : `${row.value}   (N/A)`;
      ctx.fillText(valText, x + colW, y + 14);

      // Bar Track
      drawRoundedRect(ctx, x, y + 28, colW, 14, 7);
      ctx.fillStyle = "rgba(30, 41, 59, 0.95)";
      ctx.fill();

      // Bar Fill
      const fillW = Math.max(12, (colW * Math.min(100, Math.max(0, pct))) / 100);
      drawRoundedRect(ctx, x, y + 28, fillW, 14, 7);
      ctx.fillStyle = t.bar;
      ctx.fill();
    });
  }

  // Footer
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(52, H - 72);
  ctx.lineTo(W - 52, H - 72);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    "Powered by FDL (Football Data Lab) · Deterministic Official PL Data",
    52,
    H - 46
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#34d399";
  ctx.font = "700 14px system-ui, -apple-system, sans-serif";
  ctx.fillText("fip-theta.vercel.app", W - 52, H - 46);

  triggerDownload(canvas, `fip-${payload.fileSlug}.png`);
}

export function downloadCompareCardPng(payload: CompareCardPayload): void {
  const W = 1200;
  const H = 675;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Base background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#020617");
  bg.addColorStop(0.5, "#0f172a");
  bg.addColorStop(1, "#020617");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Dual corner glows (Emerald left, Sky right)
  const leftGlow = ctx.createRadialGradient(220, 130, 10, 220, 130, 380);
  leftGlow.addColorStop(0, "rgba(16, 185, 129, 0.2)");
  leftGlow.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = leftGlow;
  ctx.fillRect(0, 0, W, H);

  const rightGlow = ctx.createRadialGradient(980, 130, 10, 980, 130, 380);
  rightGlow.addColorStop(0, "rgba(56, 189, 248, 0.2)");
  rightGlow.addColorStop(1, "rgba(2, 6, 23, 0)");
  ctx.fillStyle = rightGlow;
  ctx.fillRect(0, 0, W, H);

  // Outer Frame
  drawRoundedRect(ctx, 24, 24, W - 48, H - 48, 28);
  ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
  ctx.lineWidth = 2;
  ctx.stroke();

  // Top Header
  drawRoundedRect(ctx, 52, 44, 54, 28, 8);
  ctx.fillStyle = "#10b981";
  ctx.fill();
  ctx.fillStyle = "#020617";
  ctx.font = "900 15px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("FIP", 79, 63);

  ctx.textAlign = "left";
  ctx.fillStyle = "#94a3b8";
  ctx.font = "700 13px system-ui, -apple-system, sans-serif";
  ctx.fillText("HEAD-TO-HEAD COMPARISON CARD · FDL ENGINE", 118, 63);

  // Player A (Left) vs Player B (Right)
  ctx.textAlign = "left";
  ctx.fillStyle = "#34d399";
  ctx.font = "900 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(fitText(ctx, payload.nameA, 480), 52, 130);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(fitText(ctx, payload.metaA, 480), 52, 156);

  // VS badge
  ctx.textAlign = "center";
  ctx.fillStyle = "#64748b";
  ctx.font = "900 22px system-ui, -apple-system, sans-serif";
  ctx.fillText("VS", W / 2, 134);

  ctx.textAlign = "right";
  ctx.fillStyle = "#38bdf8";
  ctx.font = "900 32px system-ui, -apple-system, sans-serif";
  ctx.fillText(fitText(ctx, payload.nameB, 480), W - 52, 130);
  ctx.fillStyle = "#cbd5e1";
  ctx.font = "600 15px system-ui, -apple-system, sans-serif";
  ctx.fillText(fitText(ctx, payload.metaB, 480), W - 52, 156);

  // Comparison Rows (up to 6)
  const rows = payload.rows.slice(0, 6);
  const startY = 196;
  const rowStep = 66;
  const barHalfW = 360;
  const centerX = W / 2;

  rows.forEach((row, idx) => {
    const y = startY + idx * rowStep;
    const maxVal = Math.max(Math.abs(row.numA), Math.abs(row.numB), 0.001);
    const ratioA = Math.min(1, Math.max(0.06, Math.abs(row.numA) / maxVal));
    const ratioB = Math.min(1, Math.max(0.06, Math.abs(row.numB) / maxVal));

    const aWins = row.lowerIsBetter ? row.numA < row.numB : row.numA > row.numB;
    const bWins = row.lowerIsBetter ? row.numB < row.numA : row.numB > row.numA;

    // Metric Label (center)
    ctx.textAlign = "center";
    ctx.fillStyle = "#cbd5e1";
    ctx.font = "700 14px system-ui, -apple-system, sans-serif";
    ctx.fillText(row.label.toUpperCase(), centerX, y + 14);

    // Value A (left)
    ctx.textAlign = "left";
    ctx.fillStyle = aWins ? "#34d399" : "#e2e8f0";
    ctx.font = `${aWins ? "900" : "700"} 18px system-ui, -apple-system, sans-serif`;
    ctx.fillText(row.valA, 52, y + 40);

    // Value B (right)
    ctx.textAlign = "right";
    ctx.fillStyle = bWins ? "#38bdf8" : "#e2e8f0";
    ctx.font = `${bWins ? "900" : "700"} 18px system-ui, -apple-system, sans-serif`;
    ctx.fillText(row.valB, W - 52, y + 40);

    // Left Track & Fill (Player A, grows right-to-left from center-14)
    const leftTrackX = centerX - 14 - barHalfW;
    drawRoundedRect(ctx, leftTrackX, y + 26, barHalfW, 14, 7);
    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.fill();

    const fillAW = barHalfW * ratioA;
    drawRoundedRect(ctx, centerX - 14 - fillAW, y + 26, fillAW, 14, 7);
    ctx.fillStyle = aWins ? "#10b981" : "rgba(16, 185, 129, 0.45)";
    ctx.fill();

    // Right Track & Fill (Player B, grows left-to-right from center+14)
    const rightTrackX = centerX + 14;
    drawRoundedRect(ctx, rightTrackX, y + 26, barHalfW, 14, 7);
    ctx.fillStyle = "rgba(30, 41, 59, 0.9)";
    ctx.fill();

    const fillBW = barHalfW * ratioB;
    drawRoundedRect(ctx, rightTrackX, y + 26, fillBW, 14, 7);
    ctx.fillStyle = bWins ? "#38bdf8" : "rgba(56, 189, 248, 0.45)";
    ctx.fill();
  });

  // Footer
  ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(52, H - 70);
  ctx.lineTo(W - 52, H - 70);
  ctx.stroke();

  ctx.textAlign = "left";
  ctx.fillStyle = "#64748b";
  ctx.font = "600 13px system-ui, -apple-system, sans-serif";
  ctx.fillText(
    "FIP Cross-Season Compare · Official Premier League Data (22/23 – 26/27)",
    52,
    H - 44
  );

  ctx.textAlign = "right";
  ctx.fillStyle = "#34d399";
  ctx.font = "700 14px system-ui, -apple-system, sans-serif";
  ctx.fillText("fip-theta.vercel.app", W - 52, H - 44);

  triggerDownload(canvas, `fip-compare-${payload.fileSlug}.png`);
}