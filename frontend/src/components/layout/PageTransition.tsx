"use client";

import { AnimatePresence, motion } from "motion/react";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { useSmoothScroll } from "../motion/SmoothScrollProvider";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

/**
 * G4. Route transition: the incoming page fades and slides up while a gold edge line sweeps across the top of the
 * viewport. Reduced motion: opacity only. After each navigation (not the first load) scroll returns to top (unless
 * the user pressed Back/Forward, which keeps the browser's restoration), focus moves to the page <h1> and the new
 * title is announced.
 *
 * Deviation: only the entrance is animated. With the App Router the exiting subtree already receives the next
 * route's content, so an exit animation would flash the wrong page.
 */
export function PageTransition({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const { scrollTo } = useSmoothScroll();
  const first = useRef<string | null>(null);
  const popped = useRef(false);
  const [announcement, setAnnouncement] = useState("");
  // Server markup and the first client render must be fully visible (no-JS and LCP safe), so the entrance only
  // plays after a client-side navigation. Derived during render so it is already true on the navigating render.
  const [nav, setNav] = useState({ path: pathname, navigated: false });
  if (nav.path !== pathname) setNav({ path: pathname, navigated: true });

  useEffect(() => {
    const onPop = () => {
      popped.current = true;
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    // Act only on a real route change. `scrollTo` can change identity (smooth scrolling toggles with reduced
    // motion), which would otherwise re-run this effect on the first load and steal focus to the h1.
    if (first.current === pathname) return;
    if (first.current === null) {
      first.current = pathname;
      return;
    }
    first.current = pathname;
    if (popped.current) popped.current = false;
    else scrollTo(0, { immediate: true });

    const id = window.setTimeout(() => {
      const h1 = document.querySelector<HTMLElement>("main h1");
      if (h1) {
        h1.setAttribute("tabindex", "-1");
        h1.focus({ preventScroll: true });
      }
      setAnnouncement(document.title ? `Navigated to ${document.title}` : "");
    }, 120);
    return () => window.clearTimeout(id);
  }, [pathname, scrollTo]);

  return (
    <>
      <motion.div
        key={pathname}
        initial={!nav.navigated ? false : reduced ? { opacity: 0 } : { opacity: 0, y: 28 }}
        animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0 }}
        transition={{ duration: reduced ? 0.2 : 0.7, ease: EASE_OUT }}
      >
        {children}
      </motion.div>
      <AnimatePresence>
        {!reduced && nav.navigated ? (
          <motion.div
            key={`edge-${pathname}`}
            aria-hidden="true"
            initial={{ scaleX: 0, opacity: 1, originX: 0 }}
            animate={{ scaleX: 1, opacity: 0 }}
            transition={{ duration: 0.9, ease: EASE_OUT, opacity: { delay: 0.5, duration: 0.4 } }}
            className="pointer-events-none fixed inset-x-0 top-0 z-[74] h-px bg-gold-gradient"
          />
        ) : null}
      </AnimatePresence>
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>
    </>
  );
}
