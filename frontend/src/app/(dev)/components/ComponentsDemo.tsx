"use client";

import type { ReactNode } from "react";
import { PRELOADER_STORAGE_KEY } from "@/components/layout/Preloader";
import { MagneticButton } from "@/components/motion/MagneticButton";
import { ImageReveal } from "@/components/motion/ImageReveal";
import { Marquee } from "@/components/motion/Marquee";
import { ScrubbedParagraph } from "@/components/motion/ScrubbedParagraph";
import { SplitTextReveal } from "@/components/motion/SplitTextReveal";
import { HeroBackdrop } from "@/components/motion/HeroBackdrop";
import { SignatureSVG } from "@/components/motion/SignatureSVG";
import { Timeline } from "@/components/motion/Timeline";
import { CareersInterestForm } from "@/components/forms/CareersInterestForm";
import { ContactForm } from "@/components/forms/ContactForm";
import { ValueCardGrid } from "@/components/sections/ValueCardGrid";
import { CategoryPanel } from "@/components/ui/CategoryPanel";
import { ContactTiles } from "@/components/ui/ContactTiles";
import { Markdown } from "@/components/ui/Markdown";
import { TableOfContents } from "@/components/ui/TableOfContents";
import { Suspense } from "react";
import { useSmoothScroll } from "@/components/motion/SmoothScrollProvider";
import { TiltCard } from "@/components/motion/TiltCard";
import { CategoryPlate } from "@/components/ui/CategoryPlate";
import { GoldButton } from "@/components/ui/GoldButton";
import { GoldGradientText } from "@/components/ui/GoldGradientText";
import { Skeleton } from "@/components/ui/Skeleton";
import { SpotlightCard } from "@/components/ui/SpotlightCard";
import { useToast } from "@/components/ui/Toast";
import { categorySlugs } from "@/lib/config/site.config";
import { useUiStore } from "@/stores/ui";

function Demo({ name, note, children }: { name: string; note: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`demo-${name}`} className="border-t border-hairline py-12">
      <h2 id={`demo-${name}`} className="font-display text-display-md">
        {name}
      </h2>
      <p className="mt-2 mb-8 max-w-prose text-sm text-ink-500">{note}</p>
      {children}
    </section>
  );
}

const NAMES: Record<string, string> = {
  "home-appliances": "Home Appliances",
  "beauty-personal-care": "Beauty & Personal Care",
  electronics: "Electronics",
  "groceries-daily-essentials": "Groceries & Daily Essentials",
  "kitchen-household": "Kitchen & Household",
  "fashion-lifestyle": "Fashion & Lifestyle",
};

/** Every F1 component with a one-line note. Development only (see page.tsx). */
export function ComponentsDemo() {
  const { toast } = useToast();
  const { scrollTo, isSmooth } = useSmoothScroll();
  const setMenuOpen = useUiStore((s) => s.setMenuOpen);

  return (
    <div className="container-site pt-[120px] pb-24">
      <p className="eyebrow">Development only</p>
      <h1 className="mt-4 font-display text-display-xl">Component demo</h1>
      <p className="mt-4 max-w-prose text-ink-500">
        Every motion component renders complete content without JavaScript and under reduced motion.
        Toggle your OS reduced-motion setting to compare. Smooth scroll is {isSmooth ? "on" : "off"}{" "}
        here.
      </p>

      <Demo
        name="Preloader"
        note="Global, plays once per session. Click to clear the session flag and reload."
      >
        <GoldButton
          variant="ghost"
          onClick={() => {
            window.sessionStorage.removeItem(PRELOADER_STORAGE_KEY);
            window.location.reload();
          }}
        >
          Replay preloader
        </GoldButton>
      </Demo>

      <Demo
        name="CustomCursor, ScrollProgress, Header, SmoothScrollProvider, PageTransition, FloatingWhatsApp, Footer, SkipLink"
        note="Global chrome, live on this page. Cursor needs a mouse; hover the cards and buttons below."
      >
        <GoldButton variant="ghost" onClick={() => scrollTo("#site-footer")}>
          Smooth-scroll to footer
        </GoldButton>
      </Demo>

      <Demo
        name="MenuOverlay"
        note="Opens the full overlay. Try Tab (trapped), Escape (closes, focus returns here)."
      >
        <GoldButton onClick={() => setMenuOpen(true)}>Open menu overlay</GoldButton>
      </Demo>

      <Demo
        name="SplitTextReveal"
        note="Words (or characters) rise from masks. The accessible name is the full text."
      >
        <SplitTextReveal as="h3" className="font-display text-display-lg">
          Quality Products for Every <GoldGradientText>Lifestyle</GoldGradientText>
        </SplitTextReveal>
        <SplitTextReveal as="p" by="char" className="mt-6 font-display text-display-md">
          Character reveal
        </SplitTextReveal>
      </Demo>

      <Demo name="ScrubbedParagraph" note="Each word moves from 20% to 100% opacity as you scroll.">
        <ScrubbedParagraph className="max-w-3xl font-display text-display-md">
          SK AURUM is an emerging Indian consumer products brand founded by Sumanth Kumar M. We aim
          to bring a wide variety of quality products together under one trusted brand.
        </ScrubbedParagraph>
      </Demo>

      <Demo
        name="Marquee"
        note="Alternating outlined and filled words; speed follows scroll velocity. Static wrapped row when reduced."
      >
        <Marquee
          items={["PREMIUM QUALITY", "AFFORDABLE PRICES", "TRUST", "TRANSPARENCY", "INNOVATION"]}
        />
      </Demo>

      <Demo
        name="GoldButton and MagneticButton"
        note="Solid and ghost; fill sweeps from the left. The magnetic wrapper pulls toward a fine pointer."
      >
        <div className="flex flex-wrap items-center gap-6">
          <MagneticButton>
            <GoldButton arrow>Solid button</GoldButton>
          </MagneticButton>
          <GoldButton variant="ghost">Ghost button</GoldButton>
        </div>
      </Demo>

      <Demo
        name="GoldGradientText"
        note="One key word per heading, with a slow shimmer. Flat gold when reduced."
      >
        <p className="font-display text-display-lg">
          Premium <GoldGradientText>Quality</GoldGradientText>
        </p>
      </Demo>

      <Demo
        name="CategoryPlate, ImageReveal, TiltCard, SpotlightCard"
        note="Generated placeholder plates (deterministic per slug), revealed with a clip-path mask. Hover for tilt and spotlight (fine pointers)."
      >
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categorySlugs.map((slug) => (
            <TiltCard key={slug} data-cursor="view">
              <SpotlightCard>
                <ImageReveal>
                  <CategoryPlate slug={slug} name={NAMES[slug] ?? slug} />
                </ImageReveal>
                <p className="p-4 font-display text-display-md">{NAMES[slug]}</p>
              </SpotlightCard>
            </TiltCard>
          ))}
        </div>
      </Demo>

      <Demo name="Skeleton" note="Light shimmer placeholder. Static when reduced.">
        <div className="grid gap-4 sm:grid-cols-3">
          <Skeleton className="aspect-[4/5]" />
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-6 w-1/2" />
        </div>
      </Demo>

      <Demo
        name="Surfaces, gold text tiers and hairlines"
        note="White canvas, ivory sections with a faint paper tooth, deep gold for any gold text, bright gold for lines and fills only."
      >
        <div className="grid gap-6 md:grid-cols-2">
          <div className="border border-hairline bg-paper-50 p-8">
            <p className="eyebrow">Eyebrow on white (gold-800)</p>
            <p className="mt-4 font-display text-display-md text-gold-700">Display in gold-700</p>
            <p className="mt-2 text-ink-500">Secondary text in ink-500.</p>
            <div className="mt-6 h-px bg-gold-500" />
          </div>
          <div className="surface-ivory border border-hairline p-8">
            <p className="eyebrow">Eyebrow on ivory (gold-800)</p>
            <p className="mt-4 font-display text-display-md text-gold-700">Display in gold-700</p>
            <p className="mt-2 text-ink-500">Secondary text in ink-500.</p>
            <div className="mt-6 h-px bg-gold-500" />
          </div>
        </div>
      </Demo>

      <Demo
        name="HeroBackdrop"
        note="Canvas light on white after first paint; static CSS gradient for reduced motion, low power and touch."
      >
        <div className="relative h-72 overflow-hidden border border-hairline bg-paper-50">
          <HeroBackdrop />
        </div>
      </Demo>

      <Demo
        name="CategoryPanel"
        note="Index, name, icon stroke-draw, parallax plate, 6 degree tilt."
      >
        <div className="h-[26rem] max-w-4xl">
          <CategoryPanel
            index={2}
            category={{
              id: "demo",
              slug: "electronics",
              name: "Electronics",
              description: "Mobile phones, computers and electronic accessories.",
              iconKey: "electronics",
              sortOrder: 3,
              seoTitle: null,
              seoDescription: null,
              coverImage: null,
            }}
          />
        </div>
      </Demo>

      <Demo name="ValueCardGrid" note="Five pillars with icon draw-on and a gold line.">
        <ValueCardGrid
          items={[
            "Quality products",
            "Affordable pricing",
            "A wide range",
            "Customer-focused service",
            "Trust and transparency",
          ]}
        />
      </Demo>

      <Demo name="Timeline" note="Scrubbed gold line; nodes ignite as it reaches them.">
        <Timeline
          steps={[
            { title: "First aim", body: "We aim to do the first thing." },
            { title: "Second aim", body: "We aim to do the second thing." },
            { title: "Third aim", body: "We aim to do the third thing." },
          ]}
        />
      </Demo>

      <Demo name="SignatureSVG" note="Stroke-drawn founder signature.">
        <SignatureSVG />
      </Demo>

      <Demo name="ContactTiles" note="Call, email, WhatsApp and form tiles.">
        <ContactTiles />
      </Demo>

      <Demo
        name="ContactForm and CareersInterestForm"
        note="Floating labels, inline errors, honeypot, success state."
      >
        <div className="grid gap-16">
          <Suspense fallback={null}>
            <ContactForm
              categories={categorySlugs.map((slug) => ({ slug, name: NAMES[slug] ?? slug }))}
            />
          </Suspense>
          <CareersInterestForm />
        </div>
      </Demo>

      <Demo
        name="Markdown and TableOfContents"
        note="Safe renderer with heading ids; TOC tracks the active section."
      >
        <div className="grid gap-8 lg:grid-cols-[14rem_1fr]">
          <TableOfContents
            items={[
              { id: "one", text: "First" },
              { id: "two", text: "Second" },
            ]}
          />
          <Markdown source={"## First\n\nSome **text**.\n\n## Second\n\n- one\n- two"} />
        </div>
      </Demo>

      <Demo
        name="Toast"
        note="Slides in bottom right with a gold bar; polite live region; auto-dismisses."
      >
        <GoldButton
          variant="ghost"
          onClick={() =>
            toast({ title: "Message sent", description: "We will get back to you soon." })
          }
        >
          Show a toast
        </GoldButton>
      </Demo>
    </div>
  );
}
