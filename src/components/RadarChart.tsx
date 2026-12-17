"use client";

export interface RadarAxis {
  label: string;
  valueA: number; // 0 to 100
  valueB?: number; // optional 0 to 100 for head-to-head
}

export default function RadarChart({
  axes,
  labelA,
  labelB,
  colorA = "#34d399",
  colorB = "#38bdf8",
  size = 300,
}: {
  axes: RadarAxis[];
  labelA: string;
  labelB?: string;
  colorA?: string;
  colorB?: string;
  size?: number;
}) {
  const count = axes.length;
  if (count < 3) return null;

  const cx = size / 2;
  const cy = size / 2;
  const radius = size * 0.33;
  const labelRadius = radius + 24;
  const rings = [25, 50, 75, 100];

  // Built-in responsive padding inside viewBox so labels never clip on mobile
  const padX = 74;
  const padY = 30;

  const pointAt = (index: number, r: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const pctPointAt = (index: number, pct: number) => {
    const r = (Math.max(0, Math.min(100, pct)) / 100) * radius;
    return pointAt(index, r);
  };

  const buildPolygon = (values: number[]) =>
    values
      .map((v, i) => {
        const pt = pctPointAt(i, v);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(" ");

  const polyA = buildPolygon(axes.map((a) => a.valueA));
  const hasB = axes.some((a) => a.valueB !== undefined);
  const polyB = hasB ? buildPolygon(axes.map((a) => a.valueB ?? 0)) : null;

  return (
    <div className="flex w-full flex-col items-center py-2">
      <svg
        viewBox={`${-padX} ${-padY} ${size + padX * 2} ${size + padY * 2}`}
        className="h-auto w-full max-w-[380px]"
      >
        {/* Concentric grid rings */}
        {rings.map((ring) => (
          <polygon
            key={ring}
            points={buildPolygon(Array(count).fill(ring))}
            fill="none"
            stroke="rgba(148, 163, 184, 0.16)"
            strokeWidth={ring === 100 ? 1.2 : 1}
          />
        ))}

        {/* Axis spokes & cleanly separated outer labels */}
        {axes.map((axis, i) => {
          const outer = pointAt(i, radius);
          const rawLabel = pointAt(i, labelRadius);
          const dx = rawLabel.x - cx;
          const dy = rawLabel.y - cy;

          const isTopOrBottom = Math.abs(dx) < 14;
          const textAnchor: "start" | "middle" | "end" = isTopOrBottom
            ? "middle"
            : dx > 0
              ? "start"
              : "end";

          const xOffset = isTopOrBottom ? 0 : dx > 0 ? 6 : -6;
          const yOffset =
            dy < -radius * 0.6 ? -8 : dy > radius * 0.6 ? 10 : 0;

          return (
            <g key={axis.label}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="rgba(148, 163, 184, 0.16)"
                strokeWidth={1}
              />
              <text
                x={rawLabel.x + xOffset}
                y={rawLabel.y + yOffset}
                textAnchor={textAnchor}
                dominantBaseline="middle"
                className="fill-slate-300 text-[11px] font-medium"
              >
                {axis.label}
              </text>
            </g>
          );
        })}

        {/* Player B polygon */}
        {polyB && (
          <g>
            <polygon
              points={polyB}
              fill={colorB}
              fillOpacity={0.2}
              stroke={colorB}
              strokeWidth={2}
            />
            {axes.map((axis, i) => {
              const pt = pctPointAt(i, axis.valueB ?? 0);
              return (
                <circle
                  key={`b-${axis.label}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={3.5}
                  fill={colorB}
                />
              );
            })}
          </g>
        )}

        {/* Player A polygon */}
        <g>
          <polygon
            points={polyA}
            fill={colorA}
            fillOpacity={0.24}
            stroke={colorA}
            strokeWidth={2.2}
          />
          {axes.map((axis, i) => {
            const pt = pctPointAt(i, axis.valueA);
            return (
              <circle
                key={`a-${axis.label}`}
                cx={pt.x}
                cy={pt.y}
                r={3.8}
                fill={colorA}
              />
            );
          })}
        </g>
      </svg>

      {/* Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300">
        <span className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: colorA }}
          />
          {labelA}
        </span>
        {labelB && (
          <span className="flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: colorB }}
            />
            {labelB}
          </span>
        )}
      </div>
    </div>
  );
}