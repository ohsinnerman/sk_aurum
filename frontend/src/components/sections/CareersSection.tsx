"use client";

import { useState } from "react";
import { CareersInterestForm } from "@/components/forms/CareersInterestForm";
import { GoldButton } from "@/components/ui/GoldButton";
import type { CareerOpening } from "@/lib/types";

/**
 * Openings (or the honest empty state) beside the interest form. "Express interest" preselects the opening in the
 * form and scrolls to it.
 */
export function CareersSection({
  openings,
  emptyState,
}: {
  openings: readonly CareerOpening[];
  emptyState: string;
}) {
  const [selected, setSelected] = useState<CareerOpening | null>(null);

  return (
    <div className="grid gap-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-24">
      <div>
        <h2 className="font-display text-display-lg text-ink-900">Openings</h2>
        {openings.length === 0 ? (
          <p className="mt-6 max-w-[40ch] text-body-lg text-ink-500">{emptyState}</p>
        ) : (
          <ul className="mt-8 divide-y divide-hairline border-y border-hairline">
            {openings.map((o) => (
              <li key={o.id} className="py-6">
                <h3 className="font-display text-display-md text-ink-900">{o.title}</h3>
                <p className="eyebrow mt-2">{[o.location, o.type].filter(Boolean).join(" · ")}</p>
                <p className="mt-3 text-ink-500">{o.description}</p>
                <div className="mt-5">
                  <GoldButton
                    variant="ghost"
                    onClick={() => {
                      setSelected(o);
                      document
                        .getElementById("interest-form")
                        ?.scrollIntoView({ behavior: "smooth", block: "start" });
                    }}
                    aria-pressed={selected?.id === o.id}
                  >
                    {selected?.id === o.id ? "Selected" : "Express interest"}
                  </GoldButton>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div id="interest-form" className="scroll-mt-28">
        <h2 className="mb-8 font-display text-display-lg text-ink-900">Express your interest</h2>
        <CareersInterestForm
          opening={selected ? { id: selected.id, title: selected.title } : null}
        />
      </div>
    </div>
  );
}
