import { CategoryPlate } from "@/components/ui/CategoryPlate";
import type { Media } from "@/lib/types";
import { cn } from "@/lib/utils";

interface CategoryCoverProps {
  slug: string;
  name: string;
  iconKey?: string;
  /** The category's cover photograph from the CMS; the generated plate is shown while there is none. */
  cover: Media | null | undefined;
  className?: string;
  /** Plate only: leave the icon out (a parent draws its own). */
  hideIcon?: boolean;
}

/** The category's cover photograph, or the generated placeholder plate until one is uploaded. */
export function CategoryCover({
  slug,
  name,
  iconKey,
  cover,
  className,
  hideIcon,
}: CategoryCoverProps) {
  if (!cover) {
    return (
      <CategoryPlate
        slug={slug}
        name={name}
        iconKey={iconKey}
        hideIcon={hideIcon}
        className={className}
      />
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- CMS media URLs are arbitrary hosts
    <img
      src={cover.url}
      alt={cover.alt}
      width={cover.width}
      height={cover.height}
      loading="lazy"
      decoding="async"
      className={cn("block w-full bg-paper-100 object-cover", className)}
    />
  );
}
