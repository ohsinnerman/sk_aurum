"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { siteConfig, whatsappLink } from "@/lib/config/site.config";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { cn } from "@/lib/utils";

/**
 * Fixed WhatsApp button on every page (H8). The ring pulses softly for 3 cycles, then stops.
 * Lifts above the footer (#site-footer) so it never sits on footer links. The menu overlay stacks above it,
 * so it cannot cover the overlay's bottom actions.
 */
export function FloatingWhatsApp({ text = siteConfig.defaultWhatsAppText }: { text?: string }) {
  const reduced = useReducedMotion();
  const [pulsing, setPulsing] = useState(true);
  const ref = useRef<HTMLAnchorElement>(null);

  // Lift above the footer when it scrolls into view.
  useEffect(() => {
    const footer = document.getElementById("site-footer");
    const el = ref.current;
    if (!footer || !el) return;
    const update = () => {
      const overlap = Math.max(0, window.innerHeight - footer.getBoundingClientRect().top);
      el.style.transform = overlap ? `translateY(-${overlap}px)` : "";
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <a
      ref={ref}
      href={whatsappLink(text)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Chat with ${siteConfig.brandName} on WhatsApp`}
      data-floating-whatsapp=""
      className="group fixed right-4 bottom-4 z-[45] inline-flex size-14 items-center justify-center rounded-full border border-gold-500 bg-paper-50 text-gold-700 shadow-[0_6px_20px_-6px_rgb(140_109_31/0.35)] transition-colors duration-hover ease-out-expo hover:bg-gold-500 hover:text-ink-900 sm:right-6 sm:bottom-6"
    >
      {!reduced && pulsing ? (
        <span
          aria-hidden="true"
          onAnimationEnd={() => setPulsing(false)}
          className={cn(
            "absolute inset-0 rounded-full border-2 border-gold-400",
            "animate-[whatsapp-pulse_2.4s_var(--ease-out-expo)_3]",
          )}
        />
      ) : null}
      <MessageCircle aria-hidden="true" className="relative size-6" strokeWidth={1.5} />
    </a>
  );
}
