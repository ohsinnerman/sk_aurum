import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/config/site.config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.brandName,
    short_name: siteConfig.brandName,
    description: siteConfig.tagline,
    start_url: "/",
    display: "standalone",
    // Manifest values cannot reference CSS variables: paper-50 (white).
    background_color: "#FFFFFF",
    theme_color: "#FFFFFF",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
