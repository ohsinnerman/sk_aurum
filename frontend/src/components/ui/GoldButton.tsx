import { ArrowUpRight } from "lucide-react";
import Link from "next/link";
import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "solid" | "ghost";

interface CommonProps {
  variant?: Variant;
  /** Show a trailing arrow. */
  arrow?: boolean;
  className?: string;
  children: ReactNode;
}

type LinkProps = CommonProps & { href: string } & Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    "href" | "className" | "children"
  >;
type NativeButtonProps = CommonProps & { href?: undefined } & Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    "className" | "children"
  >;
export type GoldButtonProps = LinkProps | NativeButtonProps;

const base =
  "group relative isolate inline-flex min-h-11 items-center justify-center gap-3 overflow-hidden rounded-sm px-8 py-4 font-sans text-button font-semibold uppercase tracking-button " +
  "transition-[color,border-color,transform] duration-hover ease-out-expo active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<Variant, string> = {
  solid: "bg-gold-500 text-ink-900 border border-gold-500 active:bg-gold-600",
  ghost: "border border-ink-900 text-ink-900 hover:border-gold-500 focus-visible:border-gold-500",
};

/** The fill that sweeps in from the left on hover (G: button fill sweep). */
const sweep: Record<Variant, string> = {
  solid: "bg-gold-400",
  ghost: "bg-gold-300",
};

function Inner({
  variant,
  arrow,
  children,
}: Required<Pick<CommonProps, "variant">> & Pick<CommonProps, "arrow" | "children">) {
  return (
    <>
      <span
        aria-hidden="true"
        className={cn(
          "absolute inset-0 -z-10 origin-left scale-x-0 transition-transform duration-hover ease-out-expo group-hover:scale-x-100 group-focus-visible:scale-x-100",
          sweep[variant],
        )}
      />
      <span className="relative inline-flex items-center gap-2">{children}</span>
      {arrow ? (
        <ArrowUpRight aria-hidden="true" className="relative size-4" strokeWidth={1.5} />
      ) : null}
    </>
  );
}

/**
 * The one button style system: `solid` (gold fill, ink text) and `ghost` (ink hairline, gold-tint sweep). Renders a Next link when `href`
 * is given, otherwise a native button. Minimum 44px target; 0.98 press scale.
 */
export function GoldButton(props: GoldButtonProps) {
  const { variant = "solid", arrow, className, children, ...rest } = props;
  const classes = cn(base, variants[variant], className);
  const inner = (
    <Inner variant={variant} arrow={arrow}>
      {children}
    </Inner>
  );

  if (rest.href !== undefined) {
    const { href, ...anchorProps } = rest as Omit<LinkProps, keyof CommonProps>;
    if (/^(https?:|mailto:|tel:)/.test(href)) {
      const isWeb = href.startsWith("http");
      return (
        <a
          href={href}
          className={classes}
          {...(isWeb ? { target: "_blank", rel: "noopener noreferrer" } : {})}
          {...anchorProps}
        >
          {inner}
        </a>
      );
    }
    return (
      <Link href={href} className={classes} {...anchorProps}>
        {inner}
      </Link>
    );
  }

  const {
    href: _unused,
    type,
    ...buttonProps
  } = rest as Omit<NativeButtonProps, keyof CommonProps>;
  void _unused;
  return (
    <button type={type ?? "button"} className={classes} {...buttonProps}>
      {inner}
    </button>
  );
}
