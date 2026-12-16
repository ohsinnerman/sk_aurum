import type { ReactNode } from "react";
import { Providers } from "@/components/providers/Providers";
import { PageTransition } from "./PageTransition";
import { CustomCursor } from "./CustomCursor";
import { FloatingWhatsApp } from "./FloatingWhatsApp";
import { Footer } from "./Footer";
import { Grain } from "./Grain";
import { Header } from "./Header";
import { MenuOverlay } from "./MenuOverlay";
import { Preloader } from "./Preloader";
import { ScrollProgress } from "./ScrollProgress";
import { SkipLink } from "./SkipLink";

/**
 * The full site chrome: providers, preloader, cursor, progress, grain, header, menu overlay, main (with page
 * transition), footer and floating WhatsApp. Used by the (site) layout and the component demo.
 */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <SkipLink />
      <Preloader />
      <CustomCursor />
      <ScrollProgress />
      <Grain />
      <Header />
      <MenuOverlay />
      <main id="main" tabIndex={-1}>
        <PageTransition>{children}</PageTransition>
      </main>
      <Footer />
      <FloatingWhatsApp />
    </Providers>
  );
}
