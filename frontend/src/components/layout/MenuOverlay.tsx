"use client";

import { Mail, MessageCircle, Phone, X } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, type KeyboardEvent } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import {
  mailtoLink,
  overlayNav,
  siteConfig,
  telLink,
  whatsappLink,
} from "@/lib/config/site.config";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";
import { useSmoothScroll } from "../motion/SmoothScrollProvider";
import { isActive } from "./Header";
import { Logo } from "./Logo";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * G8. Full-screen navigation overlay: all eight pages in brief order with deep-gold index numbers, each rising from a
 * clipped line; call, WhatsApp and email actions pinned at the foot. Escape closes, focus is trapped inside and
 * returns to the menu button, page scrolling (and Lenis) is locked while open.
 */
export function MenuOverlay() {
  const open = useUiStore((s) => s.menuOpen);
  const setOpen = useUiStore((s) => s.setMenuOpen);
  const reduced = useReducedMotion();
  const pathname = usePathname();
  const { stop, start } = useSmoothScroll();
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Open: remember the trigger, lock scroll, move focus in. Close: unlock and return focus.
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    stop();
    closeRef.current?.focus();
    return () => {
      start();
      previous?.focus?.();
    };
  }, [open, stop, start]);

  // Escape anywhere closes.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  // Route change closes it.
  useEffect(() => {
    setOpen(false);
  }, [pathname, setOpen]);

  const trapTab = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab") return;
    const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? []);
    if (nodes.length === 0) return;
    const first = nodes[0]!;
    const last = nodes[nodes.length - 1]!;
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !dialogRef.current?.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !dialogRef.current?.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };

  const actions = [
    { label: "Call", detail: siteConfig.phone, href: telLink, Icon: Phone, external: false },
    {
      label: "WhatsApp",
      detail: "Chat with us",
      href: whatsappLink(siteConfig.defaultWhatsAppText),
      Icon: MessageCircle,
      external: true,
    },
    { label: "Email", detail: siteConfig.email, href: mailtoLink, Icon: Mail, external: false },
  ];

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          key="menu"
          ref={dialogRef}
          id="menu-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Site menu"
          onKeyDown={trapTab}
          initial={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
          animate={reduced ? { opacity: 1 } : { clipPath: "inset(0 0 0% 0)" }}
          exit={reduced ? { opacity: 0 } : { clipPath: "inset(0 0 100% 0)" }}
          transition={{ duration: reduced ? 0.2 : 0.7, ease: EASE_OUT }}
          className="fixed inset-0 z-60 flex flex-col overflow-y-auto surface-ivory text-ink-900"
        >
          <div className="container-bleed flex h-[72px] shrink-0 items-center justify-between">
            <Logo onClick={() => setOpen(false)} />
            <button
              ref={closeRef}
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-11 items-center gap-3 rounded-sm px-3 font-sans text-button font-semibold tracking-button uppercase transition-colors duration-hover hover:text-gold-700"
              data-cursor="magnet"
            >
              <span>Close</span>
              <X aria-hidden="true" className="size-5" strokeWidth={1.5} />
            </button>
          </div>

          <nav aria-label="Site" className="container-bleed flex flex-1 items-center py-8">
            <ol className="w-full">
              {overlayNav.map((item, i) => {
                const active = isActive(pathname, item.href);
                return (
                  <li
                    key={item.href}
                    className="overflow-hidden border-b border-hairline last:border-b-0"
                  >
                    <motion.div
                      initial={reduced ? { opacity: 0 } : { y: "100%" }}
                      animate={reduced ? { opacity: 1 } : { y: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{
                        duration: reduced ? 0.2 : 0.8,
                        ease: EASE_OUT,
                        delay: reduced ? 0 : 0.2 + i * 0.06,
                      }}
                    >
                      <Link
                        href={item.href}
                        onClick={() => setOpen(false)}
                        aria-current={active ? "page" : undefined}
                        className={cn(
                          "group flex min-h-14 items-baseline gap-5 py-2 transition-colors duration-hover hover:text-gold-700 md:gap-8 md:py-2",
                          active && "text-gold-700",
                        )}
                      >
                        <span className="tabular w-8 font-sans text-sm font-medium tracking-eyebrow text-gold-800 md:w-12">
                          {item.index}
                        </span>
                        <span className="font-display text-[clamp(1.75rem,4.5vw,3.25rem)] leading-[1.15]">
                          {item.label}
                        </span>
                      </Link>
                    </motion.div>
                  </li>
                );
              })}
            </ol>
          </nav>

          <div className="sticky bottom-0 shrink-0 border-t border-hairline bg-paper-100/95 backdrop-blur-md">
            <ul className="container-bleed grid grid-cols-3 gap-2 py-3 md:gap-6 md:py-6">
              {actions.map(({ label, detail, href, Icon, external }) => (
                <li key={label}>
                  <a
                    href={href}
                    {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
                    className="flex min-h-14 flex-col items-center justify-center gap-1 rounded-sm border border-hairline px-2 py-3 text-center transition-colors duration-hover hover:border-gold-500 md:flex-row md:justify-start md:gap-4 md:px-5 md:text-left"
                  >
                    <Icon
                      aria-hidden="true"
                      className="size-5 shrink-0 text-gold-700"
                      strokeWidth={1.5}
                    />
                    <span className="min-w-0">
                      <span className="block font-sans text-button font-semibold tracking-button uppercase">
                        {label}
                      </span>
                      <span className="tabular hidden truncate text-sm text-ink-500 md:block">
                        {detail}
                      </span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
