import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/lib/config/site.config";
import { cn } from "@/lib/utils";

/** Placeholder brand mark (public/brand/logo-placeholder.svg) until the client supplies the final logo. */
export function Logo({ className, onClick }: { className?: string; onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label={`${siteConfig.brandName} home`}
      className={cn("inline-flex min-h-11 items-center", className)}
    >
      <Image
        src="/brand/logo-placeholder.svg"
        alt=""
        width={120}
        height={90}
        priority
        className="h-11 w-auto md:h-12"
      />
    </Link>
  );
}
