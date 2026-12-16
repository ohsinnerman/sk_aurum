"use client";

import { MessageCircle, PenLine, Phone } from "lucide-react";
import Link from "next/link";
import { categoryWhatsAppText, telHref } from "@/lib/content";
import { siteConfig, whatsappLink } from "@/lib/config/site.config";
import { GoldButton } from "@/components/ui/GoldButton";

interface EnquiryPanelProps {
  categoryName: string;
  categorySlug: string;
  itemName?: string | null;
  onClearItem?: () => void;
  phone?: string;
  whatsappNumber?: string;
  /** "side": sticky panel, desktop only. "bar": sticky bottom bar, below 1024px only. */
  variant: "side" | "bar";
}

/**
 * Sticky side panel (desktop) and sticky bottom bar (mobile) for a category: WhatsApp with a message prefilled with the
 * category (and the chosen item), a call link and a link to the enquiry form with the category preselected.
 */
export function EnquiryPanel({
  categoryName,
  categorySlug,
  itemName,
  onClearItem,
  phone = siteConfig.phone,
  whatsappNumber = siteConfig.whatsappNumber,
  variant,
}: EnquiryPanelProps) {
  const wa = whatsappLink(categoryWhatsAppText(categoryName, itemName), whatsappNumber);
  const enquiry = `/contact?category=${categorySlug}`;

  if (variant === "bar") {
    return (
      <div
        data-enquiry-bar=""
        className="fixed inset-x-0 bottom-0 z-30 border-t border-hairline-strong bg-paper-50/95 px-3 py-2 backdrop-blur-md lg:hidden"
      >
        <div className="mx-auto flex max-w-xl items-center gap-2">
          <a
            href={wa}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-sm bg-gold-500 px-3 text-button font-semibold tracking-button text-ink-900 uppercase"
          >
            <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.5} />
            WhatsApp
          </a>
          <a
            href={telHref(phone)}
            aria-label={`Call ${phone}`}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm border border-ink-900 text-ink-900"
          >
            <Phone aria-hidden="true" className="size-4" strokeWidth={1.5} />
          </a>
          <Link
            href={enquiry}
            aria-label="Send an enquiry"
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-sm border border-ink-900 text-ink-900"
          >
            <PenLine aria-hidden="true" className="size-4" strokeWidth={1.5} />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <aside
      aria-label={`Enquire about ${categoryName}`}
      className="hidden rounded-sm border border-hairline-strong bg-paper-50 p-8 lg:sticky lg:top-28 lg:block"
    >
      <p className="eyebrow mb-4">Enquire</p>
      <h2 className="font-display text-display-md text-ink-900">Interested in {categoryName}?</h2>
      <p className="mt-4 text-ink-500">Ask us anything. We reply by WhatsApp, phone or email.</p>
      {itemName ? (
        <p className="mt-5 flex items-center justify-between gap-3 border-y border-hairline py-3 text-sm text-ink-900">
          <span>
            About: <strong className="font-semibold">{itemName}</strong>
          </span>
          {onClearItem ? (
            <button
              type="button"
              onClick={onClearItem}
              className="inline-flex min-h-11 items-center px-2 text-ink-500 underline underline-offset-4 hover:text-ink-900"
            >
              Clear
            </button>
          ) : null}
        </p>
      ) : null}
      <div className="mt-8 flex flex-col gap-3">
        <GoldButton href={wa}>
          <MessageCircle aria-hidden="true" className="size-4" strokeWidth={1.5} />
          Enquire on WhatsApp
        </GoldButton>
        <GoldButton href={telHref(phone)} variant="ghost">
          <Phone aria-hidden="true" className="size-4" strokeWidth={1.5} />
          Call {phone}
        </GoldButton>
        <GoldButton href={enquiry} variant="ghost">
          <PenLine aria-hidden="true" className="size-4" strokeWidth={1.5} />
          Send an enquiry
        </GoldButton>
      </div>
    </aside>
  );
}
