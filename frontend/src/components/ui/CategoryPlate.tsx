import { useId } from "react";
import { Sparkles } from "lucide-react";
import { categoryIcons, hasCategoryIcon } from "@/lib/category-icons";
import { cn, hashString } from "@/lib/utils";

interface CategoryPlateProps {
  slug: string;
  /** Category name, used for the accessible label. */
  name: string;
  /** Defaults to the slug (iconKey equals slug in the contract). */
  iconKey?: string;
  className?: string;
  /** Leave the centre icon out (a parent draws its own animated icon over the plate). */
  hideIcon?: boolean;
}

/**
 * Generated placeholder product visual (brief 2.6): ivory-to-champagne gradient, a hairline gold frame, faint paper
 * noise and the category icon in thin deep-gold stroke. Deterministic per slug so each category always looks the same. Replaced by real photos
 * when the client supplies them.
 */
export function CategoryPlate({
  slug,
  name,
  iconKey,
  className,
  hideIcon = false,
}: CategoryPlateProps) {
  const uid = useId().replace(/:/g, "");
  const h = hashString(slug);
  const angle = 120 + (h % 120); // 120 to 239 degrees
  const gx = 20 + ((h >>> 8) % 60); // glow centre x
  const gy = 15 + ((h >>> 16) % 55); // glow centre y
  const key = iconKey ?? slug;
  const Icon = hasCategoryIcon(key) ? categoryIcons[key] : Sparkles;

  return (
    <div
      role="img"
      aria-label={`${name}: placeholder visual`}
      className={cn("relative isolate aspect-[4/5] w-full overflow-hidden bg-paper-100", className)}
      style={{
        backgroundImage: [
          `radial-gradient(ellipse at ${gx}% ${gy}%, color-mix(in oklab, var(--color-gold-300) 62%, transparent), transparent 64%)`,
          `linear-gradient(${angle}deg, var(--color-paper-50) 0%, var(--color-paper-100) 52%, color-mix(in oklab, var(--color-gold-300) 55%, var(--color-paper-100)) 100%)`,
        ].join(", "),
      }}
    >
      <svg
        aria-hidden="true"
        className="absolute inset-0 size-full opacity-[0.07] mix-blend-multiply"
      >
        <filter id={`plate-noise-${uid}`}>
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.85"
            numOctaves="2"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter={`url(#plate-noise-${uid})`} />
      </svg>
      <div aria-hidden="true" className="absolute inset-3 border border-gold-500/70" />
      {hideIcon ? null : (
        <div aria-hidden="true" className="absolute inset-0 flex items-center justify-center">
          <Icon className="text-gold-700" width="30%" height="30%" strokeWidth={1.25} />
        </div>
      )}
    </div>
  );
}
