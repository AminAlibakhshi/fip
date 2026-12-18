import React from "react";

interface FipLogoProps {
  className?: string;
}

export default function FipLogo({ className = "h-8 w-8" }: FipLogoProps) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="fipBg" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#0b1f24" />
          <stop offset="100%" stopColor="#070d16" />
        </linearGradient>
        <linearGradient id="fipStroke" x1="2" y1="2" x2="38" y2="38" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" />
          <stop offset="55%" stopColor="#14b8a6" />
          <stop offset="100%" stopColor="#38bdf8" />
        </linearGradient>
        <linearGradient id="fipRadarFill" x1="10" y1="8" x2="30" y2="30" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#34d399" stopOpacity="0.48" />
          <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.22" />
        </linearGradient>
      </defs>

      {/* Shield Container */}
      <rect
        x="1.5"
        y="1.5"
        width="37"
        height="37"
        rx="10"
        fill="url(#fipBg)"
        stroke="url(#fipStroke)"
        strokeWidth="1.6"
      />

      {/* Outer Pentagon (Football Panel + Radar Frame) */}
      <polygon
        points="20,7 32.4,16 27.6,30.5 12.4,30.5 7.6,16"
        stroke="#34d399"
        strokeOpacity="0.28"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />

      {/* 5 Radar Axes */}
      <g stroke="#94a3b8" strokeOpacity="0.22" strokeWidth="0.9">
        <line x1="20" y1="20" x2="20" y2="7" />
        <line x1="20" y1="20" x2="32.4" y2="16" />
        <line x1="20" y1="20" x2="27.6" y2="30.5" />
        <line x1="20" y1="20" x2="12.4" y2="30.5" />
        <line x1="20" y1="20" x2="7.6" y2="16" />
      </g>

      {/* Player Intelligence Data Polygon */}
      <polygon
        points="20,8.2 29.7,16.8 24.4,26.1 13.8,28.6 11.6,17.3"
        fill="url(#fipRadarFill)"
        stroke="url(#fipStroke)"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />

      {/* Accent Nodes */}
      <circle cx="20" cy="8.2" r="1.7" fill="#6ee7b7" />
      <circle cx="29.7" cy="16.8" r="1.5" fill="#38bdf8" />
      <circle cx="13.8" cy="28.6" r="1.5" fill="#34d399" />
      <circle cx="20" cy="20" r="2.1" fill="#ecfdf5" />
    </svg>
  );
}