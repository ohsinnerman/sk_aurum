import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Inter } from "next/font/google";
import type { ReactNode } from "react";
import { JsonLd } from "@/components/seo/JsonLd";
import { PRELOAD_BOOT_SCRIPT } from "@/components/layout/Preloader";
import { organizationJsonLd, rootMetadata, websiteJsonLd } from "@/lib/seo";
import "@/styles/globals.css";

const display = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
  display: "swap",
  variable: "--font-cormorant",
});

const body = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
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
