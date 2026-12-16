"use client";

import { useState } from "react";
import type { CategoryDetail, ProductItem } from "@/lib/types";
import { EnquiryPanel } from "./EnquiryPanel";
import { ProductGallery } from "./ProductGallery";

/**
 * The category page body: gallery and items beside the sticky enquiry panel. Choosing an item ("Ask about this")
 * adds its name to the WhatsApp message.
 */
export function CategoryBody({
  category,
  phone,
  whatsappNumber,
}: {
  category: CategoryDetail;
  phone?: string;
  whatsappNumber?: string;
}) {
  const [item, setItem] = useState<ProductItem | null>(null);

  const panelProps = {
    categoryName: category.name,
    categorySlug: category.slug,
    itemName: item?.name ?? null,
    ...(phone ? { phone } : {}),
    ...(whatsappNumber ? { whatsappNumber } : {}),
  };

  return (
    <div>
      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
        <div className="min-w-0">
          <h2 className="font-display text-display-lg text-ink-900">Gallery</h2>
          <div className="mt-10">
            <ProductGallery category={category} />
          </div>

          {category.items.length > 0 ? (
            <div className="mt-20">
              <h2 className="font-display text-display-lg text-ink-900">In this category</h2>
              <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
                {category.items.map((it) => (
                  <li key={it.id} className="flex flex-wrap items-start justify-between gap-4 py-6">
                    <div className="max-w-[52ch]">
                      <h3 className="font-display text-display-md text-ink-900">{it.name}</h3>
                      <p className="mt-2 text-ink-500">{it.description}</p>
                    </div>
                    <button
                      type="button"
                      aria-pressed={item?.id === it.id}
                      onClick={() => setItem(item?.id === it.id ? null : it)}
                      className="inline-flex min-h-11 items-center rounded-sm border border-ink-900 px-5 text-button font-semibold tracking-button uppercase transition-colors duration-hover hover:border-gold-700 aria-pressed:bg-gold-500"
                    >
                      {item?.id === it.id ? "Selected" : "Ask about this"}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
        <div className="lg:relative">
          <EnquiryPanel variant="side" {...panelProps} onClearItem={() => setItem(null)} />
        </div>
      </div>
      <EnquiryPanel variant="bar" {...panelProps} />
    </div>
  );
}
