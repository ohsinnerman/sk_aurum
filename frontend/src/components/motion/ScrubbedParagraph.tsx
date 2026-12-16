"use client";

import { useRef, type ReactNode } from "react";
import { useIsomorphicLayoutEffect } from "@/hooks/useIsomorphicLayoutEffect";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { gsap } from "@/lib/motion/gsap";
import { cn } from "@/lib/utils";

interface ScrubbedParagraphProps {
  /** Plain text. Words brighten from 20% to 100% as the paragraph scrolls through the viewport. */
  children: string;
  as?: "p" | "div" | "h2";
  className?: string;
  /** Children appended after the animated words (not scrubbed), e.g. a link. */
  after?: ReactNode;
}

/**
 * H3. Scroll-scrubbed word opacity (ScrollTrigger scrub, linear). Real text throughout: without JS or under
 * reduced motion every word is at full opacity.
 */
export function ScrubbedParagraph({
  children,
  as: Tag = "p",
  className,
  after,
}: ScrubbedParagraphProps) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const words = children.split(/\s+/).filter(Boolean);
  const Component = Tag as React.ElementType;

  useIsomorphicLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const spans = el.querySelectorAll<HTMLElement>("[data-word]");
    // The reduced-motion flag is false for the first client render, so an earlier pass may have dimmed the words.
    if (reduced) {
      spans.forEach((s) => s.style.removeProperty("opacity"));
      return;
    }
    const ctx = gsap.context(() => {
      gsap.set(spans, { opacity: 0.2 });
      gsap.to(spans, {
        opacity: 1,
        ease: "none",
        stagger: { each: 1, ease: "none" },
        duration: 1,
        scrollTrigger: { trigger: el, start: "top 82%", end: "bottom 45%", scrub: true },
      });
    }, ref);
    return () => ctx.revert();
  }, [reduced, children]);

  return (
    <Component ref={ref} className={cn(className)}>
      {words.map((w, i) => (
        <span key={i} data-word="">
          {w}
          {i < words.length - 1 ? " " : ""}
        </span>
      ))}
      {after}
    </Component>
  );
}
