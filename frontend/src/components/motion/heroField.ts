/** Pure helpers for the hero light field (kept separate from the canvas so they can be unit tested). */

export type Rgb = readonly [number, number, number];

export interface Orb {
  /** Base position as a fraction of the canvas. */
  x: number;
  y: number;
  /** Radius as a fraction of the shorter canvas side. */
  r: number;
  /** Drift phase and speed (radians, radians per second). */
  phase: number;
  speed: number;
  /** Peak alpha at the centre. */
  alpha: number;
  /** Mouse parallax depth, 0 to 1. */
  depth: number;
  tone: "soft" | "rich";
}

export interface Mote {
  x: number;
  y: number;
  size: number;
  rise: number;
  phase: number;
  alpha: number;
  depth: number;
}

/** Parse "#rrggbb" (what the CSS tokens hold). Returns null for anything else. */
export function hexToRgb(value: string): Rgb | null {
  const m = /^#([0-9a-f]{6})$/i.exec(value.trim());
  if (!m) return null;
  const n = parseInt(m[1] as string, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Small deterministic PRNG so the field looks the same on every visit. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Low-alpha champagne orbs: they should read as light falling on paper, never as dirt. */
export function createOrbs(count = 7, seed = 29): Orb[] {
  const rand = mulberry32(seed);
  return Array.from({ length: count }, (_, i) => ({
    x: 0.08 + rand() * 0.84,
    y: 0.1 + rand() * 0.8,
    r: 0.22 + rand() * 0.26,
    phase: rand() * Math.PI * 2,
    speed: 0.05 + rand() * 0.07,
    alpha: i % 3 === 0 ? 0.2 : 0.3,
    depth: 0.3 + rand() * 0.7,
    tone: i % 3 === 0 ? "rich" : "soft",
  }));
}

export function createMotes(count = 36, seed = 7): Mote[] {
  const rand = mulberry32(seed);
  return Array.from({ length: count }, () => ({
    x: rand(),
    y: rand(),
    size: 0.6 + rand() * 1.4,
    rise: 0.004 + rand() * 0.012,
    phase: rand() * Math.PI * 2,
    alpha: 0.25 + rand() * 0.35,
    depth: 0.2 + rand() * 0.8,
  }));
}

export const rgba = ([r, g, b]: Rgb, a: number): string => `rgba(${r}, ${g}, ${b}, ${a})`;
