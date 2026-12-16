# F2: SK AURUM public pages on the ALL-WHITE design (brief Phase 4)

Repo: /home/user/sk_aurum, branch main (do not switch). You own frontend/src/ EXCEPT frontend/src/content/fallback.json (backend agent owns it; read only). Do not touch backend/, docs/, DESIGN.md, root config. Do not commit. Leftovers frontend/src/lib/content.ts and markdown.ts are from an earlier stopped attempt: keep, rewrite or delete; format what you keep.

## Read first

1. SK_AURUM_CLAUDE_CODE_PROMPT.md: AMENDMENT 1 at the top first (white primary; overrides the rest), then sections 2, 3, 5 (5.1-5.5), 6, 7.
2. docs/AGENT_HANDOFF.md, DESIGN.md (white; follow tokens, contrast table, Do's/Don'ts), docs/API_CONTRACT.md.
3. Existing frontend: src/styles/globals.css, src/styles/contrast.test.ts (fails on bg-ink-_, bg-black, text-paper-_, text-gold-300..600 anywhere in src), src/components/{layout,motion,ui}, src/lib/{api-client,seo,schemas,types,utils,config/site.config}.ts, src/app/(site)/layout.tsx, placeholder src/app/(site)/page.tsx, demo src/app/(dev)/components. Reuse; fix bugs you find (report them).

## White-theme rules

- Alternate bg-paper-50 and surface-ivory; never two ivory sections in a row (footer and menu are ivory, so the last page section is white).
- Black only as text-ink-900 or hairlines (border-hairline decorative). Interactive boundaries ink-500 or darker; gold-700 focus/active.
- Gold text: small -> text-gold-800 or `eyebrow`; text-gold-700 on white any size, on ivory only 24px+ or bold 18px+; display accents only via GoldGradientText. gold-500/400/300 only for rules, fills, decorative strokes; icons beside labels text-gold-700.
- SpotlightCard is white with a hairline: visible hairline on white or place on ivory.
- Outlined type: text-stroke-ink; on ivory set [--outline-fill:var(--color-paper-100)].
- No grain; shadows only very soft and warm.
- New custom font-size tokens must be added to cn() in lib/utils.ts.
- Aesthetic: editorial luxury on white (jewellery/fashion editorial), vast white space, oversized black Cormorant serif, hairlines, gold like jewellery; never a template.
  Never invent facts. All copy from getContent()/getCategories()/getOpenings() (fallback.json behind them). Future plans are aims.

## A. Components (unit-tested with animation disabled)

- HeroBackdrop: canvas 2D slow-drifting soft gold light (champagne orbs / fine particles) that reads as light on paper; mouse parallax; next/dynamic ssr:false after first paint; static CSS radial-gradient fallback (server-rendered) for reduced motion, low power, coarse pointer; pause off-screen/hidden; DPR <= 2; aria-hidden.
- CategoryPanel: index 01-06, serif name, one-line description, lucide icon stroke-draw (gold-700), "Explore" arrow to /products/[slug]; CategoryPlate with parallax layer; TiltCard max 6deg with sheen; data-cursor="view".
- HorizontalScrollGallery: >=1024px with motion: ScrollTrigger pin + horizontal scrub; else user-driven scroll-snap carousel or vertical stack (document); DOM-order links; no page overflow.
- ValueCard (five Why Choose items, ivory section): icon draw-on, stagger, gold line growing between pillars; no counters.
- Timeline: four futurePlans.steps; scroll-scrubbed gold line; nodes ignite (gold-500 fill, gold-700 ring).
- Lightbox: layoutId shared-element open; Escape, ArrowLeft/Right, focus trap + return, swipe, role=dialog aria-modal labelled, counter "2 / 5", alt used; white high-opacity backdrop.
- ContactTiles: Call tel:+919380658749, Email mailto, WhatsApp wa.me with prefill, Form #enquiry-form; SpotlightCard; visible number/email.
- ContactForm (RHF + zod from src/lib/schemas.ts, submitEnquiry): floating labels, underline inputs (ink-500, animated gold-700 focus), inline errors with aria-describedby + aria-live summary; name, email, phone optional, category select optional (preselect from ?category=), message, consent checkbox, hidden honeypot `website` (tabIndex -1, autocomplete off), startedAt at mount; idle/submitting/success (animated gold check, "send another")/error (rate limited, network, server field errors mapped) + toast; no confetti.
- CareersInterestForm: name, email, roleInterest, message, resumeUrl optional https, openingId optional, honeypot, startedAt.
- TableOfContents: from ## headings of privacy.body; sticky desktop; IntersectionObserver active; smooth scroll via SmoothScroll context; top list on mobile.
- SignatureSVG: hand-drawn-style stroke "Sumanth Kumar M" drawn on enter (ink-900 or gold-700), accessible name "Signature of Sumanth Kumar M", no third font.
- Markdown renderer: safe, no raw HTML, heading ids for the TOC.

## B. Pages (src/app/(site)/), SSG + ISR revalidate 60, buildMetadata (unique title/description/canonical), breadcrumb JSON-LD on inner pages, exactly one h1 (tabIndex -1)

1. Home: H1 hero (eyebrow, word mask reveal with "Lifestyle" GoldGradientText shimmer, tagline, two CTAs in MagneticButton, HeroBackdrop, scroll cue: ink line + travelling gold dot); H2 Marquee (home.marquee); H3 About teaser ScrubbedParagraph + link /about; H4 HorizontalScrollGallery; H5 Why Choose (ivory) ValueCards; H6 Vision & Mission split (gold line draws down centre, clip-path slides from opposite sides); H7 Timeline; H8 Closing CTA on white ("One Brand. Endless Possibilities." huge serif with slow gold sweep, always readable; "Contact us: +91 9380658749" magnetic tel link; WhatsApp pulse 3x then stop).
2. /about: split hero ImageReveal (clip from centre) over a brand plate; ScrubbedParagraph about.body; whyChoose values grid with stagger; links to Vision & Mission and Founder.
3. /products: filter chips (All + each) as aria-pressed toggles; motion/react layout + AnimatePresence FLIP; lift/tilt/gold border on hover; stagger; ?category= in URL; works as plain links without JS.
4. /products/[slug]: generateStaticParams; notFound() unknown; parallax CategoryPlate hero; description; gallery + Lightbox; empty media -> grid of CategoryPlate variations (SR-labelled placeholders) + "Product photographs coming soon."; items if any; sticky side panel / mobile bottom bar: "Enquire on WhatsApp" prefilled "Hello SK AURUM, I would like to know more about {Category}." (+ item name), call, "Send an enquiry" -> /contact?category=slug; prev/next category.
5. /vision-mission: two huge statements with char SplitTextReveal; gold hairlines drawing; future aims below.
6. /founder: frame with gold corner brackets drawing in + honest "Portrait to be added" (no fake photo); "Sumanth Kumar M" huge italic serif; founder.bio; SignatureSVG.
7. /careers: ivory intro; careers.intro; openings or careers.emptyState ("Current openings will be announced here."); "Express interest" preselects opening; CareersInterestForm.
8. /contact: ContactTiles then ContactForm id="enquiry-form"; no address.
9. /privacy-policy: ~70ch long-form from privacy.body with TableOfContents; "Draft only..." callout at top; last updated from privacy.updatedAt.
10. Polish not-found.tsx / error.tsx (white, links home + products; retry on error).
11. Add new components to the dev demo. All nav/menu links must resolve.

## C. Quality

- Hero H1 server-rendered as LCP; reveal on transform starting immediately; none under reduced motion. Lazy-load HeroBackdrop and Lightbox. No gsap in server components.
- No horizontal overflow at 360/768/1280/1440. A11y: landmarks, one h1, visible focus, 44px targets, alt text, announced errors; contrast.test.ts stays green.
- Unit tests: ContactForm (validation, honeypot hidden, success + rate-limited with mocked submitEnquiry, category preselect), CareersInterestForm, Lightbox keyboard/Escape/focus return, TableOfContents, product filter, Timeline/ValueCard/HorizontalScrollGallery reduced-motion render, SignatureSVG name, category WhatsApp link text.
- Playwright e2e in frontend/tests/e2e/: every route 200 + unique title + one h1; menu navigation; products filter; lightbox open/close; contact form with API mocked via page.route (body has website "" and numeric startedAt); tel/mailto/wa.me links; no overflow at 360/768/1280; 404; preloader once per session. Run chromium only: `pnpm --filter frontend exec playwright test --project=chromium`. Never `playwright install`.

## Acceptance (paste results)

- frontend lint (0 warnings), typecheck, test pass; `env -u NEXT_PUBLIC_API_URL pnpm --filter frontend build` passes; e2e chromium passes; `pnpm exec prettier --check frontend` passes.
- Screenshots 1440x900 (dsf 1, preloader done or its sessionStorage key preset, custom cursor out of shot): home top, categories mid-scroll, Why Choose, closing CTA, /products, /products/electronics, /contact, /founder, /privacy-policy; 390x844: home top, /products/electronics, /contact -> /tmp/claude-0/s/068856161007/scratchpad/f2-*.png. LOOK at each and fix anything ugly, broken, overlapping, empty, muddy or black-filled. Stop servers by PID.
  Report: files (grouped), command results, one line per screenshot, deviations, items for Phase 8.
