import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/config/site.config";

export const runtime = "nodejs";
export const alt = `${siteConfig.brandName}: ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ImageResponse cannot read CSS variables, so the token values are repeated here (paper-50, ink-900, gold-500, gold-700).
const PAPER = "#FFFFFF";
const IVORY = "#F7F4EC";
const INK = "#0A0A0A";
const GOLD = "#D4AF37";
const GOLD_DEEP = "#8C6D1F";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        background: `linear-gradient(180deg, ${PAPER} 0%, ${IVORY} 100%)`,
        padding: 28,
        fontFamily: "Georgia, serif",
      }}
    >
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          border: `2px solid ${GOLD}`,
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 10, color: GOLD_DEEP }}>WELCOME TO</div>
        <div style={{ fontSize: 150, letterSpacing: 14, color: INK, marginTop: 8 }}>
          {siteConfig.brandName}
        </div>
        <div style={{ width: 160, height: 2, background: GOLD, margin: "28px 0" }} />
        <div style={{ fontSize: 38, color: GOLD_DEEP }}>{siteConfig.tagline}</div>
      </div>
    </div>,
    size,
  );
}
