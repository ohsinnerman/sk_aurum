"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { createMotes, createOrbs, hexToRgb, rgba, type Rgb } from "./heroField";

const MAX_DPR = 2;

function readToken(name: string): Rgb | null {
  return hexToRgb(getComputedStyle(document.documentElement).getPropertyValue(name));
}

/**
 * The live hero field: slow-drifting champagne orbs and a few fine gold motes on a transparent 2D canvas, tuned to
 * read as light on white paper. Colours come from the design tokens. Pauses when off-screen or the tab is hidden,
 * caps the device pixel ratio at 2, and nudges layers with the mouse (parallax). Only mounted when motion is allowed,
 * the device is not low power and the pointer is fine (see HeroBackdrop).
 */
export function HeroBackdropCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const host = canvas?.parentElement;
    const ctx = canvas?.getContext("2d");
    const soft = readToken("--color-gold-300");
    const rich = readToken("--color-gold-500");
    if (!canvas || !host || !ctx || !soft || !rich) return;

    const orbs = createOrbs();
    const motes = createMotes();
    let w = 0;
    let h = 0;
    let dpr = 1;
    const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
    let raf = 0;
    let running = false;
    let onScreen = true;
    let last = performance.now();
    let t = 0;

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      w = host.clientWidth;
      h = host.clientHeight;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;
      mouse.x += (mouse.tx - mouse.x) * 0.04;
      mouse.y += (mouse.ty - mouse.y) * 0.04;
      ctx.clearRect(0, 0, w, h);
      const side = Math.min(w, h);

      for (const o of orbs) {
        const cx = (o.x + Math.sin(t * o.speed + o.phase) * 0.06) * w + mouse.x * o.depth * 36;
        const cy =
          (o.y + Math.cos(t * o.speed * 0.8 + o.phase) * 0.05) * h + mouse.y * o.depth * 24;
        const r = o.r * side * 1.6;
        const tone = o.tone === "soft" ? soft : rich;
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        g.addColorStop(0, rgba(tone, o.alpha));
        g.addColorStop(0.55, rgba(tone, o.alpha * 0.35));
        g.addColorStop(1, rgba(tone, 0));
        ctx.fillStyle = g;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }

      for (const m of motes) {
        m.y -= m.rise * dt;
        if (m.y < -0.02) m.y = 1.02;
        const x = (m.x + Math.sin(t * 0.2 + m.phase) * 0.01) * w + mouse.x * m.depth * 18;
        const y = m.y * h + mouse.y * m.depth * 12;
        ctx.fillStyle = rgba(rich, m.alpha * (0.6 + 0.4 * Math.sin(t * 0.8 + m.phase)));
        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, Math.PI * 2);
        ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    };

    const sync = () => {
      const should = onScreen && !document.hidden;
      if (should && !running) {
        running = true;
        last = performance.now();
        raf = requestAnimationFrame(frame);
      } else if (!should && running) {
        running = false;
        cancelAnimationFrame(raf);
      }
    };

    const onMove = (e: PointerEvent) => {
      mouse.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      mouse.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);
    const io = new IntersectionObserver(
      ([entry]) => {
        onScreen = entry?.isIntersecting ?? true;
        sync();
      },
      { threshold: 0 },
    );
    io.observe(host);
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("pointermove", onMove, { passive: true });
    sync();
    const reveal = requestAnimationFrame(() => setVisible(true));

    return () => {
      running = false;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(reveal);
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("pointermove", onMove);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={cn(
        "absolute inset-0 size-full transition-opacity duration-[1600ms] ease-out-expo",
        visible ? "opacity-100" : "opacity-0",
      )}
    />
  );
}
