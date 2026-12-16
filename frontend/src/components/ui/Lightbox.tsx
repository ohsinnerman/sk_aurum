"use client";

import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, type PointerEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useSmoothScroll } from "@/components/motion/SmoothScrollProvider";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { lightboxLayoutId } from "@/lib/lightbox";

export interface LightboxSlide {
  id: string;
  /** Accessible description (the image alt text, or the placeholder label). */
  label: string;
  /** The enlarged visual. */
  render: () => ReactNode;
}

interface LightboxProps {
  slides: readonly LightboxSlide[];
  /** Open slide index, or null when closed. */
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  /** Dialog name, e.g. "Electronics gallery". */
  title: string;
}

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];
const SWIPE_PX = 48;
const FOCUSABLE = 'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';

/**
 * Modal image viewer. Shared-element open from the thumbnail (motion layoutId), Escape closes, Arrow keys and
 * swipe navigate, focus is trapped and returned to the element that opened it, and the page scroll is locked. The
 * backdrop is high-opacity white, never black.
 */
export function Lightbox({ slides, index, onIndexChange, onClose, title }: LightboxProps) {
  const open = index !== null;
  const reduced = useReducedMotion();
  const { stop, start } = useSmoothScroll();
  const labelId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<number | null>(null);
  const count = slides.length;

  // Keep the latest handlers in a ref so the key listener is bound once per open.
  const latest = useRef({ index, onIndexChange, onClose, count });
  useEffect(() => {
    latest.current = { index, onIndexChange, onClose, count };
  });

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    stop();
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      const { index: i, onIndexChange: change, onClose: close, count: n } = latest.current;
      if (e.key === "Escape") {
        e.preventDefault();
        close();
      } else if (e.key === "ArrowRight" && i !== null && n > 1) {
        e.preventDefault();
        change((i + 1) % n);
      } else if (e.key === "ArrowLeft" && i !== null && n > 1) {
        e.preventDefault();
        change((i - 1 + n) % n);
      } else if (e.key === "Tab") {
        const nodes = dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
        if (!nodes || nodes.length === 0) return;
        const first = nodes[0] as HTMLElement;
        const last = nodes[nodes.length - 1] as HTMLElement;
        const active = document.activeElement;
        if (!dialogRef.current?.contains(active)) {
          e.preventDefault();
          first.focus();
        } else if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      start();
      opener?.focus();
    };
  }, [open, stop, start]);

  if (typeof document === "undefined") return null;
  const slide = index !== null ? slides[index] : undefined;

  const go = (delta: number) => {
    if (index === null || count < 2) return;
    onIndexChange((index + delta + count) % count);
  };
  const onPointerDown = (e: PointerEvent) => {
    swipeStart.current = e.clientX;
  };
  const onPointerUp = (e: PointerEvent) => {
    if (swipeStart.current === null) return;
    const dx = e.clientX - swipeStart.current;
    swipeStart.current = null;
    if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1);
  };

  const navButton =
    "inline-flex size-12 items-center justify-center rounded-sm border border-ink-500 bg-paper-50 text-ink-900 transition-colors duration-hover hover:border-gold-700 hover:text-gold-700";

  return createPortal(
    <AnimatePresence>
      {open && slide ? (
        <motion.div
          key="lightbox"
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelId}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduced ? 0.15 : 0.35, ease: EASE }}
          className="fixed inset-0 z-[90] flex flex-col bg-paper-50/95 text-ink-900 backdrop-blur-md"
        >
          <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-6">
            <p id={labelId} className="eyebrow">
              {title}
            </p>
            <p aria-live="polite" aria-atomic="true" className="tabular text-sm text-ink-500">
              {(index ?? 0) + 1} / {count}
            </p>
            <button
              ref={closeRef}
              type="button"
              onClick={onClose}
              aria-label="Close gallery"
              className={navButton}
            >
              <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </button>
          </div>

          <div className="relative flex min-h-0 flex-1 items-center justify-center px-4 pb-6 md:px-20">
            {count > 1 ? (
              <button
                type="button"
                onClick={() => go(-1)}
                aria-label="Previous image"
                className={`${navButton} absolute left-3 z-10 md:left-6`}
              >
                <ChevronLeft aria-hidden="true" className="size-5" strokeWidth={1.5} />
              </button>
            ) : null}
            <motion.div
              key={slide.id}
              layoutId={reduced ? undefined : lightboxLayoutId(slide.id)}
              initial={reduced ? { opacity: 0 } : undefined}
              animate={{ opacity: 1 }}
              transition={{ duration: reduced ? 0.15 : 0.6, ease: EASE }}
              onPointerDown={onPointerDown}
              onPointerUp={onPointerUp}
              onPointerCancel={() => (swipeStart.current = null)}
              style={{ touchAction: "pan-y" }}
              className="relative max-h-full w-[min(88vw,64svh)] overflow-hidden rounded-sm border border-hairline-strong bg-paper-50"
            >
              {slide.render()}
            </motion.div>
            {count > 1 ? (
              <button
                type="button"
                onClick={() => go(1)}
                aria-label="Next image"
                className={`${navButton} absolute right-3 z-10 md:right-6`}
              >
                <ChevronRight aria-hidden="true" className="size-5" strokeWidth={1.5} />
              </button>
            ) : null}
          </div>
          <p className="sr-only">{slide.label}</p>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
