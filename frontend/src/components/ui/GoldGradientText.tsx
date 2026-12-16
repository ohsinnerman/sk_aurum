import type { ElementType, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface GoldGradientTextProps {
  children: ReactNode;
  /** Slow shimmer sweep (CSS background-position). Off under reduced motion via globals.css. */
  shimmer?: boolean;
  /** Use for emphasised words in headings. Defaults to italic. */
  italic?: boolean;
  as?: ElementType;
  className?: string;
}

/**
 * Gradient-filled text for ONE key word per heading (DESIGN.md). Deep-gold gradient (gold-800 to gold-650, at least 3:1 on white and ivory at every point) for display
 * sizes only. Falls back to flat gold-700 under reduced motion and when background-clip is unsupported.
 */
export function GoldGradientText({
  children,
  shimmer = true,
  italic = true,
  as: Tag = "span",
  className,
}: GoldGradientTextProps) {
  return (
    <Tag className={cn("text-gold-gradient", shimmer && "shimmer", italic && "italic", className)}>
      {children}
    </Tag>
  );
}
