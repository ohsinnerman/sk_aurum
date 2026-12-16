import { cn } from "@/lib/utils";

interface SkeletonProps {
  className?: string;
  /** Accessible loading label. Omit when a parent already announces loading. */
  label?: string;
}

/** Light shimmer placeholder. Shape it with className to match the final layout. Static under reduced motion. */
export function Skeleton({ className, label }: SkeletonProps) {
  return (
    <div
      className={cn("relative overflow-hidden rounded-sm bg-paper-200", className)}
      {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
    >
      <span
        aria-hidden="true"
        className="absolute inset-0 animate-[skeleton-shimmer_1.6s_linear_infinite] bg-linear-to-r from-transparent via-paper-50/60 to-transparent"
      />
    </div>
  );
}
