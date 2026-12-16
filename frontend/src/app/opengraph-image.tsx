import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/config/site.config";

export const runtime = "nodejs";
export const alt = `${siteConfig.brandName}: ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// ImageResponse cannot read CSS variables, so the token values are repeated here (ink-900, gold-500, gold-300, paper-100).
const INK = "#0A0A0A";
const GOLD = "#D4AF37";
const GOLD_LIGHT = "#F1DC9A";
const PAPER = "#F7F4EC";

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
        background: INK,
        border: `2px solid ${GOLD}`,
        fontFamily: "Georgia, serif",
      }}
    >
      <div style={{ fontSize: 28, letterSpacing: 10, color: GOLD }}>WELCOME TO</div>
      <div style={{ fontSize: 150, letterSpacing: 14, color: GOLD_LIGHT, marginTop: 8 }}>
        {siteConfig.brandName}
      </div>
      <div style={{ width: 160, height: 2, background: GOLD, margin: "28px 0" }} />
      <div style={{ fontSize: 38, color: PAPER }}>{siteConfig.tagline}</div>
    </div>,
    size,
  );
}
