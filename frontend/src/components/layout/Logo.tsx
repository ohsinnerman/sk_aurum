import Image from "next/image";
import Link from "next/link";
import { siteConfig } from "@/lib/config/site.config";
import { cn } from "@/lib/utils";

/** Client logo: gold SK monogram over the SK AURUM wordmark, transparent background (public/brand/sk-aurum-logo.png). */
export function Logo({ className, onClick }: { className?: string; onClick?: () => void }) {
  return (
    <Link
      href="/"
      onClick={onClick}
      aria-label={`${siteConfig.brandName} home`}
      className={cn("inline-flex min-h-11 items-center", className)}
    >
      <Image
        src="/brand/sk-aurum-logo.png"
        alt=""
        width={1000}
        height={587}
        priority
        className="h-11 w-auto md:h-14"
      />
    </Link>
  );
}
