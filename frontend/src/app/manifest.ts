import type { MetadataRoute } from "next";
import { siteConfig } from "@/lib/config/site.config";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteConfig.brandName,
    short_name: siteConfig.brandName,
    description: siteConfig.tagline,
    start_url: "/",
    display: "standalone",
    // Manifest values cannot reference CSS variables: ink-900.
    background_color: "#0A0A0A",
    theme_color: "#0A0A0A",
    icons: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }],
  };
}
