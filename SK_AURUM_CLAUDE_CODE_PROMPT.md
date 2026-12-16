# SK AURUM: Master Build Prompt for Claude Code

> **How to use this file:** Place it in the root of the repo (or paste it as your first prompt) and tell Claude Code: *"Read `SK_AURUM_CLAUDE_CODE_PROMPT.md` fully and execute it end to end. Do not skip sections. Work autonomously and only ask me if you are truly blocked."*

---

> ## AMENDMENT 1 (2026-12-16, client requirement): white is the primary colour
>
> This amendment overrides every conflicting line below (sections 3, 4.2, 4.4, 5 and 9.1 in particular).
>
> - **The site is all white.** Every section, including the hero, menu overlay, preloader and footer, sits on white (`--paper-50`) or warm ivory (`--paper-100`) alternating for rhythm. There are no black sections. "Dark sections dominate (80%)" no longer applies.
> - **Black** (`--ink-*`) is used only for text and thin lines (hairlines, rules, outlines).
> - **Gold** stays the accent, used sparingly: lines, rules, button fills, icons, highlights. Bright gold (`--gold-500` and lighter) fails contrast as text on white (2.1:1), so **gold text uses deep gold only** (`--gold-700` and darker, at least 4.5:1 for body-size text, at least 3:1 for display sizes). The signature gradient gets a deep-gold variant for text on white.
> - **Freedom to redesign:** components, effects and layouts may be rebuilt differently to suit a white, editorial luxury look (brief section 3's "portfolio-grade" intent and the motion list in section 5 still apply). Grain, glows, particles and plates are adapted to light backgrounds or dropped where they no longer serve.
> - The admin panel (section 9.1) follows the same light theme.
> - All other requirements (content, pages, enquiry channels, back end, testing, accessibility, performance) are unchanged.

---

## 0. Role, Mission and Operating Rules

You are a senior full-stack engineer and award-level front-end designer-developer. You are building a **premium brand website for a real client**, SK AURUM. The deliverable is a production-ready, deployable, tested, documented monorepo.

**Priorities, in order:**
1. **Front end excellence**: visual polish, motion design, performance, accessibility. This is the primary focus.
2. **A robust, separate back end**: secure, validated, tested, documented.
3. **Quality engineering**: tests, docs, clean git history, CI.
4. **Deployment readiness**: Vercel for the front end; a separate host for the API.

**Operating rules:**
- Work autonomously and in phases (Section 17). Commit after each phase.
- Never fabricate business facts (certifications, awards, customer counts, addresses, prices, testimonials, statistics). Use only the facts in Section 2. Where content is missing, use clearly marked placeholders (Section 2.6).
- Never commit secrets. Use `.env.example` files only.
- Prefer boring, proven tech where it is not a design differentiator.
- Respect `prefers-reduced-motion`, keyboard navigation and WCAG 2.2 AA.
- If a tool, MCP server or credential (GitHub, Vercel, database, email provider) is unavailable, do not stall. Finish everything locally, document the manual step in `docs/DEPLOYMENT.md`, and report it at the end.

**Blockers:** there are none expected. Proceed autonomously and note any deviations in the final report.

---

## 1. Project Identity

| Field | Value |
|---|---|
| Brand name | **SK AURUM** (always uppercase, with a space) |
| Tagline | **Premium Quality. Affordable Prices.** |
| Secondary line | *One Brand. Endless Possibilities.* |
| Hero eyebrow | WELCOME TO SK AURUM |
| Hero headline | **Quality Products for Every Lifestyle** |
| Founder | **Sumanth Kumar M** |
| Proposed company type | Private Limited Company (**not yet incorporated**) |
| Industry | Consumer products and retail |
| Target market | India |
| Phone | +91 9380658749 |
| Email | sumanthsumanth29060@gmail.com |
| WhatsApp deep link | `https://wa.me/919380658749` (supports `?text=` prefill) |
| Brand colours | Black, Gold, White |
| Language | English (India) |
| GitHub repo | https://github.com/ohsinnerman/sk_aurum.git |

**Legal and naming constraint (important):** Use **"SK AURUM"** *without* the "Private Limited" / "Pvt. Ltd." suffix everywhere until incorporation is officially complete. Make this a single config flag (`companySuffix` in `site.config.ts`, empty string by default) so the client can switch it on later without a code hunt.

**Unverified items (do not present as confirmed):** domain availability (skaurum.com / skaurum.in / skaurum.co.in) and company-name approval have **not** been verified. Do not hard-code a domain; read from `NEXT_PUBLIC_SITE_URL`.

---

## 2. Source-of-Truth Content (from the client brief)

### 2.1 Purpose of the website
Introduce the brand, showcase product categories, communicate business objectives, and let interested customers contact SK AURUM directly. **The initial site is informational, NOT an online shopping platform.**

### 2.2 Pages (exactly these, in this navigation order)
1. **Home**
2. **About Us**
3. **Our Products** (index + one detail page per category)
4. **Vision & Mission**
5. **Founder**
6. **Careers**
7. **Contact Us**
8. **Privacy Policy**

Primary nav: Home, About, Products, Contact (as per the brief's homepage concept). Secondary items (Vision & Mission, Founder, Careers, Privacy Policy) live in a full-screen overlay menu and the footer.

### 2.3 Approved copy (use verbatim as the base; light editing for flow is allowed, meaning must not change)

**About Us**
> SK AURUM is an emerging Indian consumer products brand founded by Sumanth Kumar M. We aim to bring a wide variety of quality products together under one trusted brand, with a focus on affordability, customer satisfaction and innovation.

**Our Vision**
> To become one of India's most trusted and recognised consumer product brands.

**Our Mission**
> To make quality products accessible and affordable to customers across India while building long-term customer relationships.

**Why Choose SK AURUM?** (render as five animated value cards)
1. Quality products
2. Affordable pricing
3. A wide range of product categories
4. Customer-focused service
5. A commitment to trust and transparency

**Our Future Plans**
> We aim to establish a comprehensive e-commerce platform, expand our product range, create employment opportunities and serve customers across India.

**Closing CTA band:** "One Brand. Endless Possibilities." with "Contact us: +91 9380658749"

### 2.4 Product categories (six; each gets a card, a detail page and a gallery)

| # | Category | Slug | Description (from brief) |
|---|---|---|---|
| 1 | Home Appliances | `home-appliances` | Refrigerators, washing machines and other household appliances. |
| 2 | Beauty & Personal Care | `beauty-personal-care` | Skincare, cosmetics and personal care products. |
| 3 | Electronics | `electronics` | Mobile phones, computers and electronic accessories. |
| 4 | Groceries & Daily Essentials | `groceries-daily-essentials` | Food products, groceries and everyday essentials. |
| 5 | Kitchen & Household | `kitchen-household` | Cookware, kitchen tools and household products. |
| 6 | Fashion & Lifestyle | `fashion-lifestyle` | Clothing, footwear, accessories and more. |

Product pages contain **photos and descriptions only**. There is **no checkout, no cart, no payment**.

### 2.5 Customer enquiry options (all four are required)
1. Direct phone call (`tel:+919380658749`)
2. Email (`mailto:sumanthsumanth29060@gmail.com`)
3. WhatsApp enquiry button (floating on all pages plus inline CTAs; prefilled message per product category)
4. Online contact form (persisted via the back end, with email notification)

Also: social media links in the footer (handles unknown, so make them configurable and hide any that are empty).

### 2.6 Placeholders policy
Product photography and final logo are **not supplied**. Until provided:
- Generate an **SVG monogram wordmark** ("SK" in a gold ring with "AURUM" in spaced serif capitals) as a temporary logo, stored in `frontend/public/brand/`. Mark clearly in the README that it is a placeholder.
- For product imagery use **tasteful on-brand generated visuals** (black and gold gradient plates with a category icon, plus subtle noise). Never use random stock photos of real brands or copyrighted images.
- Every placeholder text block (address, social handles, careers openings) must render a neutral, honest state (e.g. "Current openings will be announced here") rather than invented data.
- Add an in-repo checklist `docs/CLIENT_ASSETS_NEEDED.md`: final logo (SVG/PNG), product photos per category, social handles, registered address (once incorporated), GST/CIN (once available), founder photo and bio text, approved privacy policy text.

### 2.7 Out of scope for the initial phase
Customer or employee login, shopping cart, checkout, online payments, order tracking. **Do not build these.** Architect so they can be added later (Section 8.9, "Future e-commerce readiness"). The only authenticated area is the **admin panel** for the client.

---

## 3. Experience Concept: "Portfolio-Grade Brand Showcase"

The client wants the site to **feel like a high-end portfolio / design-studio website**, even though it is a brand and catalogue site. Think: cinematic, editorial, confident, luxurious, with generous negative space, oversized serif typography, and gold used sparingly like jewellery on black.

**Emotional targets:** premium, trustworthy, modern-Indian, aspirational but approachable (the tagline promises *affordable*). Avoid looking like a cheap marketplace or a generic template.

**Design anti-goals:** no purple gradients, no generic SaaS card grids, no stock "handshake" imagery, no default system fonts, no cluttered carousels, no autoplay audio, no motion that blocks reading.

---

## 4. Design System

### 4.1 Reference repositories (MUST be consulted first)

Before writing any UI code, clone and study these two repositories, extract their principles into `docs/DESIGN_PRINCIPLES.md` (summarised in your own words, no copied text), and apply them throughout.

| Reference | URL | Use it for |
|---|---|---|
| **Taste Skill** | https://github.com/Leonxlnx/taste-skill.git | Design taste: typographic hierarchy, spacing rhythm, restraint, avoiding generic AI-looking UI |
| **Awesome Design** | https://github.com/VoltAgent/awesome-design-md.git | Design-system references, DESIGN.md-style tokens, layout and component patterns from well-designed products |

Instructions:
- Clone both repositories into a scratch folder **outside** the project (e.g. `~/design-refs/`) so they are never committed to `sk_aurum`. Read their READMEs and any `SKILL.md`, rules or `DESIGN.md` files in full. In `awesome-design-md`, pick the 3 to 5 brand design files closest to a premium black-and-gold luxury aesthetic and learn from their structure, not their branding.
- If a clone fails (network or permissions), say so in the final report and proceed using the principles written in this file.
- Record the exact URLs and commit hashes you studied in `docs/DESIGN_PRINCIPLES.md`.
- If either repo ships a `SKILL.md`, rules file, or `DESIGN.md` templates, follow its guidance directly and create a project-level `DESIGN.md` for SK AURUM using that structure (colors, typography, components, layout, motion, do and don't).
- Record in `docs/DESIGN_PRINCIPLES.md`: (a) what you took from each, (b) how it was applied to SK AURUM, (c) three explicit "we chose NOT to do X because Y" decisions.

### 4.2 Colour tokens (Black, Gold, White)

Define as CSS variables and Tailwind theme tokens. Do not hard-code hex values in components.

| Token | Hex | Usage |
|---|---|---|
| `--ink-950` | `#050505` | Deepest background, preloader |
| `--ink-900` | `#0A0A0A` | Primary page background |
| `--ink-800` | `#121212` | Raised surfaces, cards |
| `--ink-700` | `#1C1C1C` | Borders, dividers on dark |
| `--ink-500` | `#6B6B6B` | Muted text on dark |
| `--gold-300` | `#F1DC9A` | Highlight, shine stop |
| `--gold-400` | `#E3C463` | Hover |
| `--gold-500` | `#D4AF37` | **Primary gold** |
| `--gold-600` | `#B8932A` | Pressed, deeper gold |
| `--gold-700` | `#8C6D1F` | Gold on light backgrounds (contrast safe) |
| `--paper-50` | `#FFFFFF` | Pure white, primary text on dark |
| `--paper-100` | `#F7F4EC` | Warm ivory, light sections |
| `--paper-200` | `#E9E4D6` | Light-section borders |

**Gold gradient (signature):** `linear-gradient(135deg, #8C6D1F 0%, #D4AF37 35%, #F1DC9A 50%, #D4AF37 65%, #8C6D1F 100%)`. Use for text fills, hairlines, button borders and animated shine. Keep gold to ~10% of any viewport.

**Rhythm:** dark sections dominate (80%), with 1 to 2 ivory (`--paper-100`) sections for contrast and breathing room (e.g. Why Choose Us, Careers).

**Accessibility:** body text on `--ink-900` must be `--paper-50` or `--paper-100` (contrast above 15:1). Gold text is for display sizes (18px+ bold or 24px+). Verify every pair with an automated contrast check in CI (Section 13).

### 4.3 Typography

| Role | Font (via `next/font`, self-hosted) | Notes |
|---|---|---|
| Display / headlines | **Cormorant Garamond** (or **Playfair Display** if Cormorant renders too thin) | Oversized, tight leading (0.95 to 1.05), tracking -0.02em, mixed regular and italic for emphasis |
| Body / UI | **Inter** (or **Manrope**) | 16 to 18px, line-height 1.6 |
| Eyebrows / labels | Inter, uppercase, tracking 0.24em, 11 to 12px | Gold |
| Numerals | Tabular figures | For stats and counters |

Fluid type scale with `clamp()`. Hero H1: `clamp(3rem, 9vw, 9rem)`. Never use more than two font families.

### 4.4 Layout, spacing and shape
- 12-column grid, max content width 1280px, wide hero bleed to 1600px.
- 8px spacing base. Section vertical padding `clamp(6rem, 12vw, 12rem)`.
- Corners: sharp or very slightly rounded (2 to 4px) for a luxe feel; pills only for small tags.
- Hairline borders (`1px`, 8 to 12% white) instead of heavy shadows. Gold glow only on interaction.
- Subtle film-grain noise overlay (SVG or tiny PNG, 3 to 5% opacity) on dark sections for depth.

### 4.5 Iconography and imagery
Use `lucide-react` (thin stroke, 1.25 to 1.5px) tinted gold. Product category icons must be custom-feeling: consistent stroke, same optical size.

---

## 5. Motion and Animation Specification

**The front end must feel alive, intentional and expensive.** Motion is a core deliverable. Implement the following with **GSAP + ScrollTrigger** (scroll choreography), **Framer Motion** (component and route transitions) and **Lenis** (smooth scroll). Do not stack three libraries doing the same job: GSAP owns scroll-linked and timeline work; Framer Motion owns mount/unmount, layout and route transitions; Lenis only provides smooth scroll and feeds ScrollTrigger.

### 5.1 Global
| # | Effect | Spec |
|---|---|---|
| G1 | **Smooth scroll** | Lenis, `lerp ~0.08`, synced to GSAP ticker; disabled under reduced motion and on touch devices if it hurts native feel |
| G2 | **Branded preloader** | Black screen; SK monogram ring draws via SVG stroke-dashoffset in gold; "AURUM" letters fade up with stagger; a gold hairline progress bar; then a curtain wipe (two black panels split vertically) revealing the hero. Plays once per session (`sessionStorage`), max 2.2s, skippable, never blocks LCP data |
| G3 | **Custom cursor** (desktop, fine pointer only) | Small gold dot plus trailing ring with spring lag; ring expands and shows "View" over product cards, shrinks on text, becomes a magnet on buttons. Hidden on touch |
| G4 | **Page transitions** | Gold-edged curtain or fade-slide between routes using Framer Motion `AnimatePresence`; maintain scroll restoration; focus moves to `<h1>` after transition (a11y) |
| G5 | **Scroll progress** | 2px gold progress line fixed at top |
| G6 | **Film grain** | Subtle animated grain (CSS steps animation), paused when reduced motion |
| G7 | **Sticky header behaviour** | Transparent on hero, becomes blurred black glass (`backdrop-filter`) with gold hairline on scroll; hides on scroll down, reveals on scroll up |
| G8 | **Menu overlay** | Full-screen overlay; links reveal with staggered mask-slide (text rising from a clipped line); large index numbers (01 to 08) in gold; contact details at bottom; Escape closes; focus-trapped |
| G9 | **Magnetic buttons** | Primary CTAs pull toward the cursor within a radius with eased return |
| G10 | **Link hover** | Gold underline that draws left-to-right and retracts right on leave |

### 5.2 Home page choreography (the showpiece)
| # | Section | Animation |
|---|---|---|
| H1 | **Hero** | Full-viewport. Eyebrow "WELCOME TO SK AURUM" fades in. Headline "Quality Products for Every Lifestyle" revealed **word-by-word with masked slide-up** (SplitText-style, written by hand if the GSAP plugin is unavailable), with the key word "Lifestyle" in italic gold-gradient with a slow shimmer sweep. Tagline "Premium Quality. Affordable Prices." types or fades below. Two CTAs ("Explore our products" and "Contact us"). Background: a slow-moving **gold particle field or soft gold light orbs** (canvas 2D or WebGL via `ogl`/`three` only if performance budget holds; otherwise CSS radial gradients with blur), reacting subtly to mouse parallax. A scroll-cue (thin line with a travelling gold dot) at the bottom |
| H2 | **Brand marquee** | Infinite horizontal marquee of "PREMIUM QUALITY • AFFORDABLE PRICES • TRUST • TRANSPARENCY • INNOVATION" in outlined / filled alternating type; speed reacts to scroll velocity and direction |
| H3 | **About teaser** | Large paragraph where **each word brightens from 20% to 100% opacity as you scroll** (scrubbed text reveal) |
| H4 | **Product categories** | **Pinned horizontal scroll gallery** (desktop): six category panels slide horizontally while the section is pinned; each panel has an oversized index number, category name, one-line description, an animated icon and a gold "Explore" arrow. On mobile: vertical stack or a snap carousel. Panels have parallax inner layers and a tilt-on-hover (3D, max 6°) with a moving specular gold highlight |
| H5 | **Why Choose SK AURUM** (ivory section) | Five value cards stagger in; icons draw on via stroke animation; number counters are **not** used unless backed by real data (do not invent stats). Instead use animated "pillars" with a gold line growing between them |
| H6 | **Vision and Mission split** | Two-column; as it enters, a gold vertical line draws down the center, and the left and right statements slide in from opposite sides with clip-path reveals |
| H7 | **Future plans timeline** | Vertical or horizontal timeline (e-commerce platform → expanded range → employment → nationwide reach) with a gold progress line **scrubbed by scroll** and nodes that ignite as reached. Present as aspirations ("We aim to…"), never as achieved facts |
| H8 | **Closing CTA** | Giant "One Brand. Endless Possibilities." with a slow gold gradient sweep behind it; phone number as a magnetic CTA; WhatsApp button pulses softly (stops after 3 cycles) |
| H9 | **Footer** | Oversized "SK AURUM" wordmark that fills the width and reveals on scroll (clip-path rise); link columns; socials; copyright; "Back to top" with smooth scroll |

### 5.3 Other pages
- **About:** split hero with image-reveal mask (clip-path expanding from the center); scrubbed paragraph; values grid with stagger.
- **Products index:** filterable grid (by category) with **FLIP / layout animations** (Framer Motion `layout`); card hover lifts, tilts and brightens the gold border; staggered entrance.
- **Category detail:** hero with parallax gradient plate; **gallery with lightbox** (keyboard accessible, swipe on mobile, shared-element transition from thumbnail to lightbox); sticky side panel with "Enquire on WhatsApp" prefilled with the category and any item name.
- **Vision and Mission:** two huge typographic statements with character-level reveal; background gold lines drawing.
- **Founder:** portrait slot (placeholder frame with gold corner brackets drawing in), name set in huge italic serif, short bio (use only the brief's facts plus client-supplied text; otherwise a concise neutral line), a signature-style animated SVG stroke of "Sumanth Kumar M".
- **Careers:** ivory section; honest "Current openings will be announced here" state when none; optional interest form (name, email, role interest, message, optional resume link). Do **not** invent roles. Admin can add openings (Section 8).
- **Contact:** four enquiry options as large animated tiles (Call, Email, WhatsApp, Form); the form with floating labels, animated focus underline, inline validation, success state with an animated gold check; honeypot field; subtle confetti-free success.
- **Privacy Policy:** clean, readable long-form with sticky table of contents and active-section highlighting. Draft content must be **flagged for legal review** (Section 9.3).

### 5.4 Micro-interactions
- Buttons: gold fill sweeps in from left on hover; a subtle press scale (0.98).
- Inputs: label floats; the focus ring is a gold 2px outline with offset (also the a11y focus style).
- Cards: spotlight effect (radial gold glow following the cursor inside the card via CSS variables).
- Toasts: slide in from the bottom right with a gold left bar.
- Skeletons: dark shimmer for loading states.
- Image reveal: blurred low-res placeholder → sharp with fade; clip-path mask reveal on scroll.

### 5.5 Motion rules and budgets
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` and a JS hook `useReducedMotion()`. Replace movement with simple opacity fades; disable Lenis, parallax, marquee speed reactivity, cursor, grain and particle field.
- Animate only `transform` and `opacity` (plus `clip-path`); avoid layout-thrashing properties.
- Use `will-change` sparingly and remove after animations complete.
- Kill ScrollTriggers on unmount (`gsap.context()` + `ctx.revert()`); refresh on route change and font load.
- Timing language: entrances 600 to 900ms, ease `power3.out` / `cubic-bezier(0.22, 1, 0.36, 1)`; hovers 200 to 300ms; stagger 40 to 90ms. Choose one easing family and keep it consistent.
- Performance budget: **Lighthouse mobile Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95**; LCP < 2.5s, CLS < 0.05, INP < 200ms. The heavy hero canvas must be lazy-loaded and degrade to CSS gradients on low-power devices (`navigator.hardwareConcurrency <= 4` or `saveData`).

---

## 6. Front-End Architecture

### 6.1 Stack (separate deployable: `/frontend`)
- **Next.js 15+ (App Router) + React 19 + TypeScript (strict)**
- **Tailwind CSS v4** with design tokens from Section 4
- **GSAP + ScrollTrigger**, **Framer Motion** (use `motion` package name per current docs), **Lenis**
- **shadcn/ui** primitives only where they add accessibility value (Dialog, Sheet, Form), restyled fully to the SK AURUM system
- **React Hook Form + Zod** for forms (schemas shared as a small internal package or duplicated with a contract test)
- **TanStack Query** for API calls (admin and form submission) and **Zustand** only if global UI state (menu, preloader) is needed
- `next/font`, `next/image`, `next-sitemap` or native `sitemap.ts` / `robots.ts`
- Linting and formatting: ESLint (next + a11y plugin), Prettier, `tsc --noEmit`, Husky + lint-staged
- Package manager: **pnpm** workspaces

### 6.2 Rendering strategy
- Public pages: **SSG with ISR** (revalidate on admin publish via a signed on-demand revalidation webhook or a short `revalidate` window, e.g. 60s). Content is fetched from the API at build and on revalidation.
- **Graceful fallback:** if the API is unreachable at build, fall back to `content/fallback.json` (bundled seed content) so the site always builds and renders. This guarantees the informational site never breaks.
- Admin: client-rendered, `noindex`, behind auth.

### 6.3 Folder structure (frontend)
```
frontend/
  src/
    app/
      (site)/
        page.tsx                      # Home
        about/page.tsx
        products/page.tsx
        products/[slug]/page.tsx
        vision-mission/page.tsx
        founder/page.tsx
        careers/page.tsx
        contact/page.tsx
        privacy-policy/page.tsx
        layout.tsx                    # header, footer, providers, preloader, cursor
      admin/                          # CMS UI (noindex)
        login/page.tsx
        (dashboard)/...
      api/revalidate/route.ts         # secured ISR webhook
      sitemap.ts  robots.ts  manifest.ts  not-found.tsx  error.tsx  opengraph-image.tsx
    components/
      ui/  layout/  sections/  motion/  forms/  seo/
    lib/
      api-client.ts  config/site.config.ts  motion/ (gsap setup, easings, hooks)
      seo.ts  utils.ts
    hooks/  styles/  content/fallback.json
  public/ brand/  images/  fonts/ (only if not using next/font)
  tests/ (unit, component, e2e, a11y)
```

### 6.4 Component inventory (build all, each with a Storybook story or documented demo)
`Preloader`, `CustomCursor`, `ScrollProgress`, `Header`, `MenuOverlay`, `Footer`, `SmoothScrollProvider`, `PageTransition`, `SplitTextReveal`, `ScrubbedParagraph`, `Marquee`, `MagneticButton`, `GoldButton`, `GoldGradientText`, `SpotlightCard`, `TiltCard`, `CategoryPanel`, `HorizontalScrollGallery`, `ValueCard`, `Timeline`, `ImageReveal`, `Lightbox`, `FloatingWhatsApp`, `ContactTiles`, `ContactForm`, `CareersInterestForm`, `Toast`, `Skeleton`, `TableOfContents`, `Particles/HeroBackdrop`, `SignatureSVG`.

### 6.5 SEO and metadata
- Unique `<title>` and meta description per page; Open Graph and Twitter cards; dynamic `opengraph-image` (black and gold).
- JSON-LD: `Organization` (name, founder, telephone, email, url; **omit** address/logo fields until supplied), `WebSite`, and `BreadcrumbList`. Use `Product` structured data **only** if real products with details exist (not for categories).
- `sitemap.xml`, `robots.txt`, canonical URLs, `lang="en-IN"`.
- Admin and API routes `noindex`.

### 6.6 Accessibility
Semantic landmarks, skip link, focus-visible styles, `aria-*` on overlay/lightbox/accordion, focus trapping and return, keyboard-operable everything, alt text for every image (editable in admin), minimum 44px touch targets, form errors announced (`aria-live`), no information conveyed by colour alone, respects text-scaling to 200%.

### 6.7 Analytics and consent
Add privacy-friendly analytics behind a config flag (Vercel Analytics or Plausible; off by default). If any non-essential cookies/trackers are added, include a minimal consent banner.

---

## 7. Responsive Strategy
Mobile-first. Breakpoints: 360 (min supported), 480, 768, 1024, 1280, 1536. Test at 360×640, 390×844, 768×1024, 1024×768, 1440×900, 1920×1080.
- Horizontal pinned gallery → vertical stack or snap carousel below 1024px.
- Custom cursor, tilt and magnetic effects: only for `(hover: hover) and (pointer: fine)`.
- Menu overlay is the primary mobile nav, with large touch targets and the three contact actions (call, WhatsApp, email) pinned to the bottom.
- No horizontal scroll at any width (a Playwright test enforces this).

---

## 8. Back-End Architecture

The back end is a **separate service in `/backend`**, deployed independently of the front end. It powers: contact enquiries, careers interest, admin authentication, and a lightweight **headless CMS** so the client can edit text and product photographs (a requirement in the brief).

### 8.1 Stack
- **Node.js 22 LTS + TypeScript (strict)**
- **Fastify** (fast, schema-first) with `@fastify/helmet`, `@fastify/cors`, `@fastify/rate-limit`, `@fastify/cookie`, `@fastify/multipart`, `@fastify/swagger` + Swagger UI
- **PostgreSQL** (Neon or Supabase free tier is suitable for this budget) with **Prisma ORM** and migrations
- **Zod** for validation (via `fastify-type-provider-zod`) so request, response and OpenAPI stay in sync
- **Image storage:** Cloudinary (free tier) or S3-compatible bucket, behind a `StorageProvider` interface; local-disk adapter for development and tests
- **Email:** Resend (or SMTP via Nodemailer) behind a `Mailer` interface; console/mock adapter in dev and tests
- **Auth (admin only):** email + password with **Argon2id** hashing, short-lived JWT access token in an `httpOnly`, `Secure`, `SameSite=Lax` cookie + rotating refresh token stored hashed in DB; brute-force lockout; optional TOTP 2FA as a stretch goal
- **Logging:** Pino (structured, with request IDs; redact secrets and PII)
- **Testing:** Vitest + Supertest/`fastify.inject`, Testcontainers or a dedicated test Postgres, MSW for outbound mocks
- Lint/format: ESLint, Prettier; scripts for `db:migrate`, `db:seed`

### 8.2 Folder structure (backend)
```
backend/
  src/
    app.ts  server.ts  config/env.ts (validated with Zod, fail fast)
    modules/
      auth/  contact/  careers/  products/  categories/  content/  media/  health/
        *.routes.ts  *.service.ts  *.repository.ts  *.schemas.ts  *.test.ts
    plugins/ (db, auth, rate-limit, security, swagger, error-handler)
    lib/ (storage/, mailer/, logger, errors, pagination, sanitize)
  prisma/ schema.prisma  migrations/  seed.ts
  tests/ (integration, contract, security)
  .env.example  Dockerfile  docker-compose.yml (api + postgres for local dev)
```
Layering: **routes (HTTP) → service (business rules) → repository (data)**. No Prisma calls in routes. Dependency-inject the `Mailer`, `StorageProvider` and clock for testability.

### 8.3 Data model (Prisma, indicative; refine as needed)
- `AdminUser` (id, email unique, passwordHash, role `OWNER|EDITOR`, failedAttempts, lockedUntil, createdAt)
- `RefreshToken` (id, userId, tokenHash, expiresAt, revokedAt, userAgent, ip)
- `Category` (id, slug unique, name, description, icon key, sortOrder, isPublished, seoTitle, seoDescription)
- `ProductItem` (id, categoryId, name, slug, description, isPublished, sortOrder). *Optional showcase items within a category; no price or stock fields in phase 1.* Keep `priceInPaise` nullable and unused, documented as future-use
- `MediaAsset` (id, url, publicId, alt, width, height, mimeType, bytes, blurDataUrl, createdAt) and a join to categories/items with `sortOrder`
- `ContentBlock` (key unique, e.g. `home.hero.headline`, `about.body`, `vision`, `mission`, `founder.bio`, `privacy.body`; `value` JSON/markdown; `updatedBy`, `updatedAt`). Seeded from the approved copy in Section 2.3
- `Enquiry` (id, name, email, phone nullable, categoryId nullable, message, source `FORM|WHATSAPP_CLICK`, status `NEW|READ|REPLIED|ARCHIVED`, ipHash, userAgent, createdAt)
- `CareerOpening` (id, title, location, type, description, isActive, createdAt) and `CareerInterest` (id, openingId nullable, name, email, roleInterest, message, resumeUrl nullable, createdAt)
- `SiteSetting` (singleton: phone, email, whatsapp number, social URLs, company suffix flag, analytics flag)
- `AuditLog` (actor, action, entity, entityId, diff, createdAt)

### 8.4 API surface (REST, versioned `/api/v1`, documented via OpenAPI)

**Public (no auth, rate-limited, cacheable where safe)**
| Method | Path | Purpose |
|---|---|---|
| GET | `/health` and `/health/ready` | Liveness and readiness (DB check) |
| GET | `/content` | All published content blocks and site settings |
| GET | `/categories` | Published categories, ordered |
| GET | `/categories/:slug` | Category + published items + media |
| POST | `/enquiries` | Submit contact form (Zod-validated, honeypot, rate-limited, emails owner and optionally an auto-ack to sender) |
| GET | `/careers/openings` | Active openings |
| POST | `/careers/interest` | Submit careers interest |

**Admin (auth required, role-checked, CSRF-protected for cookie auth)**
| Method | Path | Purpose |
|---|---|---|
| POST | `/admin/auth/login`, `/logout`, `/refresh` | Session lifecycle |
| GET | `/admin/me` | Current user |
| GET/PUT | `/admin/content/:key` | Read/update text blocks |
| CRUD | `/admin/categories`, `/admin/items` | Manage catalogue; reorder; publish/unpublish |
| POST/DELETE | `/admin/media` | Upload (validated type/size, EXIF stripped, resized/optimised variants, blur placeholder) and delete |
| GET/PATCH | `/admin/enquiries` | List with pagination/filter, change status, export CSV |
| CRUD | `/admin/careers/openings` | Manage openings; list interests |
| GET/PUT | `/admin/settings` | Site settings |
| POST | `/admin/publish` | Triggers the front-end ISR revalidation webhook |

Conventions: consistent JSON envelope for errors `{ error: { code, message, details?, requestId } }`; cursor or page pagination; ISO-8601 UTC timestamps; idempotency for enquiry POST via a client-supplied key.

### 8.5 Security requirements (non-negotiable)
- Validate and sanitise **all** input; escape/strip HTML in stored text; reject oversized bodies (e.g. 1 MB; uploads 5 MB per image).
- Rate limits: enquiries 5/hour/IP, login 5/15 min/IP+email, global 100/min/IP. Honeypot field + minimum-time-to-submit check; optional Cloudflare Turnstile or hCaptcha behind a feature flag.
- Helmet with a strict CSP for the admin and API; CORS allow-list from env (the front-end origins only).
- Cookies: `httpOnly`, `Secure`, `SameSite`; CSRF token for state-changing admin requests.
- Uploads: MIME sniffing, extension allow-list (jpeg, png, webp, avif), re-encode through Sharp (kills embedded payloads), randomised filenames.
- Secrets only via env; `env.ts` fails fast on missing or weak values; no secrets in logs.
- Dependency auditing (`pnpm audit`, Dependabot) and a short `docs/SECURITY.md` (threat model, data retention, incident contact).
- **Privacy:** store the minimum personal data; hash IPs; define a retention window for enquiries (e.g. delete after 24 months, configurable); provide an admin delete-by-email action.

### 8.6 Email behaviour
On new enquiry: send the owner a formatted notification (to the contact email configured in `SiteSetting`/env, defaulting to sumanthsumanth29060@gmail.com) and, if the sender consents via a checkbox, a polite auto-acknowledgement. Emails must degrade gracefully: if the mail provider fails, the enquiry is **still saved** and flagged `emailFailed` for retry; never lose a lead.

### 8.7 Caching and performance
`Cache-Control` + ETag on public GETs; in-memory LRU for `/content` and `/categories`; DB indexes on slugs, `isPublished`, `createdAt`, `status`.

### 8.8 Deployment of the back end
Dockerised. Recommend **Render / Railway / Fly.io** (Node service) + **Neon** Postgres; alternatively Vercel Serverless Functions if you adapt Fastify with `@fastify/aws-lambda`-style handlers. State the chosen approach and why in `docs/DEPLOYMENT.md`. Provide a `render.yaml` or equivalent. Include a migration step in the release process and a `/health/ready` check.

### 8.9 Future e-commerce readiness (design now, build later)
Keep `ProductItem` extensible (variants, price, stock, SKU as nullable/unused). Reserve module slots: `customers`, `cart`, `orders`, `payments` (Razorpay for India: UPI, cards, netbanking) and `shipping`. Do not implement them. Document the migration path in `docs/ROADMAP.md`, including GST invoicing, a Customer auth model separate from `AdminUser`, and webhook verification for payments.

---

## 9. Content Management (Admin Panel)

Lives in the front-end app under `/admin` (a client-rendered route group) and talks to the API.

### 9.1 Capabilities (from the brief: "editing text and product photographs")
- Edit every text block (hero, about, vision, mission, why-choose items, future plans, founder bio, careers copy, privacy policy) with a **Markdown/rich-text editor** and live preview.
- Manage categories and items: create, edit, reorder (drag and drop), publish/unpublish.
- Upload, crop, caption (alt text required) and reorder product photographs; automatic optimisation and responsive variants.
- View enquiries and career interests; mark status; export CSV.
- Edit site settings (phone, email, WhatsApp number, social links, company suffix flag).
- "Publish" button triggers revalidation. Show last-published time and a preview mode (draft vs published).
- Simple, dark, brand-aligned UI. Keyboard accessible. Mobile usable (the client may edit from a phone).

### 9.2 First-run
A secure CLI `pnpm --filter backend admin:create` to create the owner account (no default credentials shipped). Document in the README.

### 9.3 Privacy Policy content
Draft a sensible, plain-English privacy policy for an Indian informational site collecting contact-form data (what is collected, why, retention, sharing with the email/hosting providers, user rights, contact email, last-updated date). Add a visible note in the admin and in `docs/CLIENT_ASSETS_NEEDED.md`: **"Draft only. To be reviewed by a qualified lawyer, including alignment with India's Digital Personal Data Protection Act, 2023."** Do not present it to the client as legal advice.

---

## 10. Repository, Monorepo and Git Workflow

**Repo:** https://github.com/ohsinnerman/sk_aurum.git

```
sk_aurum/
  frontend/            # Next.js site + admin UI (Vercel project root)
  backend/             # Fastify API (separate deploy)
  docs/                # Architecture, design, deployment, security, roadmap, assets needed
  .github/workflows/   # ci.yml, (optional) lighthouse.yml
  .github/ISSUE_TEMPLATE/  PULL_REQUEST_TEMPLATE.md  dependabot.yml
  package.json  pnpm-workspace.yaml  .editorconfig  .gitignore  .nvmrc
  README.md  CONTRIBUTING.md  LICENSE (ask client; default to "All rights reserved" notice)
  DESIGN.md            # SK AURUM design system (see 4.1)
  SK_AURUM_CLAUDE_CODE_PROMPT.md   # this file
```

**Git rules**
1. Clone the repo, work on `main` for scaffolding, then use short-lived feature branches per phase (`feat/frontend-foundation`, `feat/backend-api`, ...), merged via PR or fast-forward as appropriate.
2. **Conventional Commits** (`feat:`, `fix:`, `docs:`, `test:`, `chore:`, `refactor:`, `perf:`). Small, meaningful commits. Never commit `.env`, `node_modules`, build output, or uploaded media.
3. **Push to the GitHub repository after every phase** (`git push origin <branch>`). If authentication fails, do not loop. Stop, finish locally and print the exact commands the human must run.
4. Tag `v0.1.0` when Phase 10 acceptance passes.

---

## 11. Deployment

### 11.1 Front end on Vercel
- Vercel project **Root Directory: `frontend`**; framework preset Next.js; install with pnpm.
- Environment variables (document in `frontend/.env.example`): `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_API_URL`, `REVALIDATE_SECRET`, optional analytics keys.
- **Check whether a Vercel MCP/CLI is available in this environment.** If yes, link and configure the project and trigger a preview deployment, then report the URL. If not, **do not block**: prepare everything (`vercel.json` only if needed, env documentation, build verified with `pnpm --filter frontend build`) and write step-by-step manual instructions in `docs/DEPLOYMENT.md`. The human will connect the GitHub repo to Vercel and deploy.
- Enable Preview deployments per PR; production on `main`.

### 11.2 Back end
As in 8.8. Provide the production checklist: env vars, migrations, seed (content blocks and categories), admin creation, CORS origin set to the Vercel domain, and a post-deploy smoke test script (`scripts/smoke.sh`).

### 11.3 Domain and HTTPS
HTTPS is provided by Vercel automatically. Document how to attach `skaurum.com` / `.in` / `.co.in` **once the client has verified availability and purchased the domain**. Note the budget range from the brief for expectations (domain ₹700 to ₹1,500/yr, hosting ₹1,500 to ₹3,500/yr). Prefer free tiers to stay within it.

---

## 12. Documentation Deliverables (everything documented)

| File | Contents |
|---|---|
| `README.md` | What it is, screenshots/GIF placeholders, tech stack, quick start (3 commands), env vars table, scripts, project structure, deployment links |
| `docs/ARCHITECTURE.md` | System diagram (Mermaid), data flow (build-time fetch, ISR, enquiry flow, admin publish flow), key decisions and trade-offs (ADRs) |
| `docs/DESIGN_PRINCIPLES.md` and `DESIGN.md` | See 4.1; tokens, components, motion language |
| `docs/API.md` + live Swagger at `/docs` | Generated from the OpenAPI spec |
| `docs/DEPLOYMENT.md` | Vercel and API host steps, env vars, rollback |
| `docs/SECURITY.md` | Threat model, controls, retention |
| `docs/TESTING.md` | Test strategy, how to run each suite, coverage targets |
| `docs/CLIENT_ASSETS_NEEDED.md` | Items the client must supply, and legal-review flags |
| `docs/ADMIN_GUIDE.md` | Non-technical guide with step-by-step instructions for the client to edit text and photos |
| `docs/ROADMAP.md` | Phase 2 e-commerce plan, accounts, payments, delivery |
| `CONTRIBUTING.md` | Branching, commit style, PR checklist |

Use clear headings, tables and Mermaid diagrams. Document *why*, not only *what*. Inline TSDoc for non-obvious functions.

---

## 13. Testing Strategy (everything tested)

### 13.1 Back end (target: ≥ 85% line coverage; 100% on auth and validation paths)
- **Unit:** services, validators, sanitisers, token logic, rate-limit helpers, storage and mailer adapters.
- **Integration (`fastify.inject` + real test Postgres):** every endpoint: happy path, validation failure, auth failure, permission failure, pagination, idempotency.
- **Security tests:** SQL/NoSQL injection payloads, XSS payloads in text fields, oversized bodies, MIME spoofing on uploads, brute-force lockout, CSRF rejection, CORS from a disallowed origin, JWT tampering/expiry, rate-limit enforcement, honeypot trap.
- **Contract tests:** responses validated against the OpenAPI schema; a shared-schema test ensuring the front-end Zod schemas match the API.
- **Resilience:** mailer failure still stores the enquiry; storage failure returns a clean error; DB down → `/health/ready` fails.

### 13.2 Front end
- **Unit/component (Vitest + React Testing Library):** forms (validation messages, success/error states), nav/overlay (focus trap, Escape), lightbox (keyboard), utility hooks (`useReducedMotion`, `useMediaQuery`). Motion components are tested for **behaviour with animation disabled** (reduced-motion path), not for pixels.
- **End-to-end (Playwright, Chromium + WebKit + mobile viewport):** visit every route; navigate via the menu; submit the contact form (mock API); WhatsApp/tel/mailto link correctness; filter products; open/close lightbox; admin login → edit text → upload image → publish (against a test API); preloader plays once per session; no horizontal overflow at 360/768/1280; 404 page.
- **Accessibility:** `@axe-core/playwright` on every page (zero serious/critical violations); keyboard-only traversal test; colour-contrast checks of token pairs.
- **Visual regression (optional but preferred):** Playwright screenshots of key sections with animations frozen/`reducedMotion: 'reduce'`.
- **Performance:** Lighthouse CI against the budgets in 5.5; fail CI on regression.
- **SEO:** test that each page has a unique title/description, a canonical tag, valid JSON-LD; sitemap lists all public routes.

### 13.3 CI (`.github/workflows/ci.yml`)
On every push/PR: install (pnpm cache) → lint → typecheck → backend tests (with Postgres service) → frontend unit tests → build both → Playwright e2e + axe → Lighthouse CI → upload reports. Protect `main`: CI must pass.

---

## 14. Quality Bar and Definition of Done

A phase is done only when: code compiles under strict TS with zero lint errors, relevant tests pass, docs for that phase are written, and work is committed and pushed.

**Final acceptance checklist**
- [ ] All eight pages exist and match Section 2.
- [ ] Six categories with detail pages and photo galleries; admin can add/replace photos and edit text.
- [ ] All four enquiry channels work (call, email, WhatsApp, form); form stores to DB and emails the owner; failures don't lose leads.
- [ ] Black, gold and white palette via tokens only; typography per 4.3.
- [ ] Every animation in Section 5 implemented, with a reduced-motion fallback.
- [ ] No shopping cart, checkout, payments or customer login anywhere.
- [ ] "Private Limited" suffix absent by default; domain not hard-coded.
- [ ] No invented facts, statistics or testimonials.
- [ ] Lighthouse and a11y budgets met; no horizontal overflow; keyboard-complete.
- [ ] Backend coverage and security tests pass; OpenAPI docs live.
- [ ] CI green on `main`; repo pushed to https://github.com/ohsinnerman/sk_aurum.git.
- [ ] Build passes for Vercel (`frontend`); deployment doc complete; Vercel connection either done or clearly documented as a manual step.
- [ ] README lets a new developer run everything in under 10 minutes.

---

## 15. Local Development Experience
- `pnpm install` at the root installs everything.
- `docker compose up -d db` starts Postgres; `pnpm --filter backend db:migrate && pnpm --filter backend db:seed`.
- `pnpm dev` runs both frontend (`:3000`) and backend (`:4000`) concurrently.
- `.env.example` in each package with every variable commented.
- Seed script loads the approved copy and six categories so the site looks complete on first run.

---

## 16. Reporting Format (what you tell the human at the end)
Provide a concise summary: what was built, the repo URL and branch/tag, how to run it, test results and coverage numbers, Lighthouse scores, the Vercel status (connected / manual steps), the list of **placeholders needing client assets**, the legal-review flags, and any deviations from this prompt with reasons.

---

## 17. Execution Plan (follow in order; commit and push after each phase)

1. **Phase 1: Recon and setup.** Clone repo; inspect it; read this file fully; study the two design repositories (4.1); write `DESIGN.md` and `docs/DESIGN_PRINCIPLES.md`; init the pnpm monorepo, tooling, Husky, CI skeleton, `.gitignore`, `.env.example` files.
2. **Phase 2: Design system and foundations (frontend).** Tokens, fonts, Tailwind theme, global styles, grain, layout shell, Lenis + GSAP setup, reduced-motion infrastructure, config files, fallback content, SEO utilities.
3. **Phase 3: Core motion components.** Preloader, cursor, header, menu overlay, page transitions, scroll progress, SplitTextReveal, ScrubbedParagraph, Marquee, MagneticButton, SpotlightCard, TiltCard, ImageReveal, with tests.
4. **Phase 4: Public pages.** Home (full choreography), About, Products and category detail, Vision & Mission, Founder, Careers, Contact, Privacy Policy, 404 and error pages. Wire to the API client with fallback content.
5. **Phase 5: Backend foundation.** Config, DB schema and migrations, plugins (security, rate limit, errors, swagger), health, logging, seed.
6. **Phase 6: Backend features.** Content, categories/items, media upload pipeline, enquiries and mailer, careers, auth, admin endpoints, audit log, retention job, with tests as you go.
7. **Phase 7: Admin UI.** Login, dashboard, content editor, catalogue and media manager, enquiries inbox, settings, publish and revalidate.
8. **Phase 8: Integration and hardening.** Connect ISR + webhook, end-to-end flows, security tests, performance pass (bundle analysis, image optimisation, lazy loading), accessibility pass, cross-browser check.
9. **Phase 9: Documentation and CI.** Finish all docs in Section 12; full CI incl. Lighthouse; coverage reports.
10. **Phase 10: Deploy and verify.** Verify production build; configure/prepare Vercel and the API host; smoke test; tag `v0.1.0`; produce the final report (Section 16).
