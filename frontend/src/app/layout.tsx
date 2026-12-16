import type { Metadata, Viewport } from "next";
import { Manrope, Playfair_Display } from "next/font/google";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/seo/JsonLd";
import { PRELOAD_BOOT_SCRIPT } from "@/components/layout/Preloader";
import { organizationJsonLd, rootMetadata, websiteJsonLd } from "@/lib/seo";
import "@/styles/globals.css";

const display = Playfair_Display({
  subsets: ["latin"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-display-face",
});

const body = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-body-face",
});

export const metadata: Metadata = rootMetadata;

export const viewport: Viewport = {
  themeColor: "#FFFFFF", // = paper-50; metadata cannot read CSS variables
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-IN" className={`${display.variable} ${body.variable}`} suppressHydrationWarning>
      <body>
        {/* Blocking inline script as the first thing in <body>, so it runs before anything paints. It is deliberately not
            in an explicit <head>: a hand-written <head> in the root layout makes React hydrate the document head, and the
            head elements Next and React hoist there race with hydration, intermittently failing it (React #418). */}
        <script dangerouslySetInnerHTML={{ __html: PRELOAD_BOOT_SCRIPT }} />
        {children}
        <JsonLd data={organizationJsonLd()} />
        <JsonLd data={websiteJsonLd()} />
      </body>
    </html>
  );
}
