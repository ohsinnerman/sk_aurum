import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Tailwind Merge must know our custom `text-*` font sizes (globals.css `--text-*` tokens); otherwise it reads
 * `text-display-xl` as a colour and drops it whenever a real text colour is also present.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: ["hero", "display-xl", "display-lg", "display-md", "body-lg", "eyebrow", "button"],
        },
      ],
    },
  },
});

/** Merge class names, resolving Tailwind conflicts. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/** Deterministic 32-bit string hash (FNV-1a). Used for per-slug visual variation. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

export const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));
