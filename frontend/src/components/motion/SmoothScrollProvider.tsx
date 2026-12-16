"use client";

import Lenis from "lenis";
import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { gsap, ScrollTrigger } from "@/lib/motion/gsap";

export interface ScrollToOptions {
  offset?: number;
  immediate?: boolean;
  duration?: number;
}

export interface SmoothScrollApi {
  /** Scroll to a pixel position, a CSS selector, or an element. Works with and without Lenis. */
  scrollTo: (target: number | string | HTMLElement, options?: ScrollToOptions) => void;
  /** Lock page scrolling (Lenis and native). Used by the menu overlay. */
  stop: () => void;
  start: () => void;
  /** True when Lenis is driving the scroll. */
  isSmooth: boolean;
}

function nativeScrollTo(
  target: number | string | HTMLElement,
  { offset = 0, immediate = false }: ScrollToOptions = {},
  reduced = false,
) {
  const behavior: ScrollBehavior = immediate || reduced ? "auto" : "smooth";
  if (typeof target === "number") {
    window.scrollTo({ top: target + offset, behavior });
    return;
  }
  const el = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY + offset;
  window.scrollTo({ top, behavior });
}

const fallbackApi: SmoothScrollApi = {
  scrollTo: (t, o) => nativeScrollTo(t, o),
  stop: () => {
    document.documentElement.style.overflow = "hidden";
  },
  start: () => {
    document.documentElement.style.overflow = "";
  },
  isSmooth: false,
};

const SmoothScrollContext = createContext<SmoothScrollApi>(fallbackApi);

/** Access smooth-scroll helpers. Safe outside the provider (falls back to native scrolling). */
export function useSmoothScroll(): SmoothScrollApi {
  return useContext(SmoothScrollContext);
}

/**
 * G1. Lenis (lerp 0.08) driven by the GSAP ticker so ScrollTrigger and smooth scroll share one clock.
 * Disabled under reduced motion and on coarse pointers (native scroll).
 */
export function SmoothScrollProvider({ children }: { children: ReactNode }) {
  const reduced = useReducedMotion();
  const coarse = useMediaQuery("(pointer: coarse)", false);
  const enabled = !reduced && !coarse;
  const lenisRef = useRef<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!enabled) return;
    const lenis = new Lenis({ lerp: 0.08, smoothWheel: true, autoRaf: false });
    lenisRef.current = lenis;
    const offScroll = lenis.on("scroll", () => ScrollTrigger.update());
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) ScrollTrigger.refresh();
    });
    return () => {
      cancelled = true;
      offScroll();
      gsap.ticker.remove(tick);
      gsap.ticker.lagSmoothing(500, 33);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [enabled]);

  // Layout changes with each route: recalculate trigger positions once the new page has mounted.
  useEffect(() => {
    const id = window.setTimeout(() => ScrollTrigger.refresh(), 150);
    return () => window.clearTimeout(id);
  }, [pathname]);

  const scrollTo = useCallback<SmoothScrollApi["scrollTo"]>(
    (target, options = {}) => {
      const lenis = lenisRef.current;
      if (lenis) {
        lenis.scrollTo(target, {
          offset: options.offset ?? 0,
          immediate: options.immediate ?? false,
          ...(options.duration !== undefined ? { duration: options.duration } : {}),
        });
      } else {
        nativeScrollTo(target, options, reduced);
      }
    },
    [reduced],
  );

  const stop = useCallback(() => {
    lenisRef.current?.stop();
    document.documentElement.style.overflow = "hidden";
  }, []);
  const start = useCallback(() => {
    lenisRef.current?.start();
    document.documentElement.style.overflow = "";
  }, []);

  const value = useMemo<SmoothScrollApi>(
    () => ({ scrollTo, stop, start, isSmooth: enabled }),
    [scrollTo, stop, start, enabled],
  );

  return <SmoothScrollContext.Provider value={value}>{children}</SmoothScrollContext.Provider>;
}
