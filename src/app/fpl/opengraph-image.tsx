import { ImageResponse } from "next/og";

export const alt = "FIP FPL Hub — Live Team Analyzer, Chip Advisor & Rival Spy";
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
            "linear-gradient(135deg, #06141b 0%, #0b2239 50%, #063729 100%)",
          color: "#f8fafc",
          fontFamily: "system-ui, -apple-system, Segoe UI, sans-serif",
        }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "48px",
                height: "48px",
                borderRadius: "12px",
                backgroundImage:
                  "linear-gradient(135deg, #10b981 0%, #38bdf8 100%)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "21px",
                fontWeight: 900,
                color: "#020617",
              }}
            >
              FIP
            </div>
            <span
              style={{
                fontSize: "22px",
                fontWeight: 800,
                letterSpacing: "0.08em",
                color: "#38bdf8",
              }}
            >
              FPL HUB · ZERO-LOGIN ANALYZER
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 18px",
              borderRadius: "999px",
              border: "1px solid rgba(56, 189, 248, 0.4)",
              backgroundColor: "rgba(56, 189, 248, 0.14)",
              fontSize: "15px",
              fontWeight: 700,
              color: "#7dd3fc",
            }}
          >
            LIVE 2026/27 SEASON
          </div>
        </div>

        {/* Main Message */}
        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              fontSize: "62px",
              fontWeight: 900,
              lineHeight: 1.06,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Audit Your FPL Squad in Seconds
          </div>
          <div
            style={{
              fontSize: "24px",
              lineHeight: 1.4,
              color: "#cbd5e1",
              maxWidth: "920px",
            }}
          >
            Enter your numeric FPL Team ID for instant Live GW Points, Smart
            Chip timing, Mini-League Rival Spy, and budget-fitting transfers.
          </div>
        </div>

        {/* Feature Row */}
        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div style={{ display: "flex", gap: "16px" }}>
            {[
              { tag: "MATCHDAY", title: "Live GW Points" },
              { tag: "2026/27 RULES", title: "Smart Chip Advisor" },
              { tag: "MINI-LEAGUE", title: "Rival Spy H2H" },
              { tag: "PLANNER", title: "5-GW Fixture Swing" },
            ].map((card) => (
              <div
                key={card.title}
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                  padding: "16px 18px",
                  borderRadius: "16px",
                  border: "1px solid rgba(52, 211, 153, 0.28)",
                  backgroundColor: "rgba(2, 6, 23, 0.65)",
                }}
              >
                <span
                  style={{
                    fontSize: "12px",
                    fontWeight: 800,
                    letterSpacing: "0.1em",
                    color: "#38bdf8",
                  }}
                >
                  {card.tag}
                </span>
                <span
                  style={{
                    fontSize: "19px",
                    fontWeight: 800,
                    color: "#ffffff",
                  }}
                >
                  {card.title}
                </span>
              </div>
            ))}
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "16px",
              color: "#94a3b8",
            }}
          >
            <span>fip-theta.vercel.app/fpl</span>
            <span>Official FPL API + FDL xP Model · 100% Free</span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}