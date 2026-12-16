"use client";

import { Menu } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { primaryNav } from "@/lib/config/site.config";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/stores/ui";
import { Logo } from "./Logo";

const SCROLLED_AT = 80;
const HIDE_AFTER = 240;

/** True when `href` is the current page (exact for home, prefix for sections like /products/slug). */
export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * G7. Transparent over the hero, white glass (80% white, blurred) with a gold hairline once scrolled past 80px. Hides on
 * scroll down and returns on scroll up (transform only). Under reduced motion it stays visible and only the
 * background changes. The menu button opens the full overlay at every width.
 */
export function Header() {
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const menuOpen = useUiStore((s) => s.menuOpen);
  const toggleMenu = useUiStore((s) => s.toggleMenu);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    let lastY = window.scrollY;
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = window.scrollY;
      setScrolled(y > SCROLLED_AT);
      if (y < HIDE_AFTER) setHidden(false);
      else if (y > lastY + 4) setHidden(true);
      else if (y < lastY - 4) setHidden(false);
      lastY = y;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const hide = hidden && !reduced && !menuOpen;

  return (
    <header
      data-scrolled={scrolled}
      className={cn(
        "fixed inset-x-0 top-0 z-50 h-[72px] border-b transition-[transform,background-color,border-color] duration-500 ease-out-expo",
        scrolled
          ? "border-gold-500/40 bg-paper-50/80 backdrop-blur-xl"
          : "border-transparent bg-transparent",
        hide ? "-translate-y-full" : "translate-y-0",
      )}
    >
      <div className="container-bleed flex h-full items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2 lg:gap-10">
          <nav aria-label="Primary" className="hidden lg:block">
            <ul className="flex items-center gap-10">
              {primaryNav.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={active ? "page" : undefined}
                      className="link-underline inline-flex min-h-11 items-center font-sans text-button font-semibold tracking-button text-ink-900 uppercase"
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <button
            type="button"
            onClick={toggleMenu}
            aria-expanded={menuOpen}
            aria-controls="menu-overlay"
            aria-haspopup="dialog"
            className="inline-flex min-h-11 items-center gap-3 rounded-sm px-3 font-sans text-button font-semibold tracking-button text-ink-900 uppercase transition-colors duration-hover hover:text-gold-700"
            data-cursor="magnet"
          >
            <span>Menu</span>
            <Menu aria-hidden="true" className="size-5" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </header>
  );
}
