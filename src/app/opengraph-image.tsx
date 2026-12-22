import { ImageResponse } from "next/og";

export const alt = "FIP — Premier League & FPL Intelligence Platform";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          backgroundImage:
            "linear-gradient(135deg, #070b12 0%, #0b1626 55%, #06281e 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        {/* Top Brand Bar */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "54px",
                height: "54px",
                borderRadius: "14px",
                backgroundImage:
                  "linear-gradient(135deg, #10b981 0%, #34d399 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "24px",
                fontWeight: 900,
                color: "#020617",
                letterSpacing: "-0.04em",
              }}
            >
              FIP
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{
                  fontSize: "20px",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                  color: "#34d399",
                }}
              >
                FOOTBALL INTELLIGENCE PLATFORM
              </span>
              <span style={{ fontSize: "15px", color: "#94a3b8" }}>
                Powered by Football Data Lab (FDL)
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              padding: "10px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(52, 211, 153, 0.35)",
              backgroundColor: "rgba(16, 185, 129, 0.14)",
              fontSize: "15px",
              fontWeight: 700,
              color: "#6ee7b7",
            }}
          >
            PREMIER LEAGUE · 5 SEASONS LIVE
          </div>
        </div>

        {/* Center Headline */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "60px",
              fontWeight: 900,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Premier League &amp; FPL Intelligence
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.4,
              color: "#cbd5e1",
              maxWidth: "940px",
            }}
          >
            Find, compare, and scout 2,900+ player-seasons alongside a
            zero-login FPL Team Analyzer, Live GW Points, Smart Chip Advisor,
            and Mini-League Rival Spy.
          </div>
        </div>

        {/* Bottom 4 Feature Cards */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", gap: "16px" }}>
            {[
              { label: "5-SEASON DATABASE", value: "2,906 Player-Seasons" },
              { label: "FPL HUB", value: "Live GW Points + xP" },
              { label: "STRATEGY ENGINE", value: "Smart Chip Advisor" },
              { label: "HEAD-TO-HEAD", value: "Mini-League Rival Spy" },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  padding: "16px 18px",
                  borderRadius: "16px",
                  border: "1px solid rgba(255, 255, 255, 0.1)",
                  backgroundColor: "rgba(15, 23, 42, 0.72)",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    letterSpacing: "0.1em",
                    color: "#34d399",
                  }}
                >
                  {item.label}
                </span>
                <span
                  style={{
                    fontSize: "18px",
                    fontWeight: 800,
                    color: "#f8fafc",
                  }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontSize: "16px",
              color: "#94a3b8",
            }}
          >
            <span>fip-theta.vercel.app</span>
            <span>Zero Login · Auto-Synced Daily · 100% Free</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}