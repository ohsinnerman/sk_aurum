import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SectionProps {
  children: ReactNode;
  /** White (paper-50) or warm ivory (paper-100). Never put two ivory sections next to each other. */
  tone?: "white" | "ivory";
  id?: string;
  "aria-labelledby"?: string;
  className?: string;
  innerClassName?: string;
  /** Use the wide (1600px) container. */
  bleed?: boolean;
  /** No top padding: follows a section of the same tone, so the two read as one. */
  flush?: boolean;
}

/** A page section on the white/ivory rhythm with the standard vertical padding and equal side edges. */
export function Section({
  children,
  tone = "white",
  id,
  "aria-labelledby": labelledBy,
  className,
  innerClassName,
  bleed = false,
  flush = false,
}: SectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={labelledBy}
      style={flush ? { paddingTop: 0 } : undefined}
      className={cn("section-pad", tone === "ivory" ? "surface-ivory" : "bg-paper-50", className)}
    >
      <div className={cn(bleed ? "container-bleed" : "container-site", innerClassName)}>
        {children}
      </div>
    </section>
  );
}
