"use client";

import { MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { GoldButton } from "@/components/ui/GoldButton";

/**
 * Inline WhatsApp CTA. Once it scrolls into view, a gold ring pulses three times and then stops (the animation runs
 * 3 iterations and holds its transparent end state). No pulse under reduced motion.
 */
export function PulsingWhatsApp({ href, children }: { href: string; children: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [pulse, setPulse] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setPulse(true);
          io.disconnect();
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <span ref={ref} className="relative inline-flex">
      {pulse ? (
        <span
          aria-hidden="true"
          data-pulse=""
          className="pointer-events-none absolute inset-0 rounded-sm border-2 border-gold-400 motion-reduce:hidden animate-[whatsapp-pulse_2.4s_var(--ease-out-expo)_3_forwards]"
        />
      ) : null}
      <GoldButton href={href}>
        <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.5} />
        {children}
      </GoldButton>
    </span>
  );
}
