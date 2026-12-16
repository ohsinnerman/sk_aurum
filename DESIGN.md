---
version: alpha
name: SK AURUM design system
description: A cinematic black-and-gold brand showcase for an Indian consumer products brand. Near-black canvas (ink-900), white and ivory type, and a single accent, gold, used like jewellery at roughly 10% of any viewport. Cormorant Garamond display over Inter body. Sharp 0 to 4px corners, hairline borders instead of shadows, generous 120px+ section rhythm, generated gold-on-black plates as the only imagery until real photography is supplied. Motion is intentional, one easing family, and only ever adds to content that is already complete and readable.

colors:
  ink-950: "#050505"
  ink-900: "#0A0A0A"
  ink-800: "#121212"
  ink-700: "#1C1C1C"
  ink-500: "#6B6B6B"
  gold-300: "#F1DC9A"
  gold-400: "#E3C463"
  gold-500: "#D4AF37"
  gold-600: "#B8932A"
  gold-700: "#8C6D1F"
  paper-50: "#FFFFFF"
  paper-100: "#F7F4EC"
  paper-200: "#E9E4D6"
  gold-gradient: "linear-gradient(135deg, #8C6D1F 0%, #D4AF37 35%, #F1DC9A 50%, #D4AF37 65%, #8C6D1F 100%)"
  hairline-on-dark: "rgba(255,255,255,0.10)"
  hairline-on-light: "#E9E4D6"

typography:
  display-hero:
    fontFamily: "'Cormorant Garamond', 'Playfair Display', Georgia, serif"
    fontSize: "clamp(3rem, 9vw, 9rem)"
    fontWeight: 500
    lineHeight: 0.95
    letterSpacing: "-0.02em"
  display-xl:
    fontFamily: "'Cormorant Garamond', Georgia, serif"
    fontSize: "clamp(2.5rem, 6vw, 6rem)"
    fontWeight: 500
    lineHeight: 1.0
    letterSpacing: "-0.02em"
  display-lg:
    fontFamily: "'Cormorant Garamond', Georgia, serif"
    fontSize: "clamp(2rem, 4vw, 3.75rem)"
    fontWeight: 500
    lineHeight: 1.05
    letterSpacing: "-0.02em"
  display-md:
    fontFamily: "'Cormorant Garamond', Georgia, serif"
    fontSize: "clamp(1.5rem, 2.5vw, 2.25rem)"
    fontWeight: 500
    lineHeight: 1.1
    letterSpacing: "-0.01em"
  body-lg:
    fontFamily: "'Inter', system-ui, sans-serif"
    fontSize: "clamp(1.0625rem, 1.2vw, 1.125rem)"
    fontWeight: 400
    lineHeight: 1.6
  body:
    fontFamily: "'Inter', system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.6
  eyebrow:
    fontFamily: "'Inter', system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.4
    letterSpacing: "0.24em"
    textTransform: uppercase
  button:
    fontFamily: "'Inter', system-ui, sans-serif"
    fontSize: "0.8125rem"
    fontWeight: 600
    lineHeight: 1
    letterSpacing: "0.14em"
    textTransform: uppercase
  numeral:
    fontFamily: "'Inter', system-ui, sans-serif"
    fontSize: "inherit"
    fontFeatureSettings: "'tnum' 1"

rounded:
  none: 0px
  sm: 2px
  md: 4px
  pill: 9999px # small tags only

spacing:
  base: 8px
  xxs: 4px
  xs: 8px
  sm: 16px
  md: 24px
  lg: 32px
  xl: 48px
  xxl: 64px
  section: "clamp(6rem, 12vw, 12rem)"

components:
  nav-bar:
    backgroundColor: "transparent over hero; rgba(10,10,10,0.72) + backdrop-blur once scrolled"
    textColor: "{colors.paper-50}"
    border: "1px solid {colors.hairline-on-dark} (gold hairline when scrolled)"
    height: 72px
  button-primary:
    backgroundColor: "{colors.gold-500}"
    textColor: "{colors.ink-900}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "16px 32px"
    hover: "{colors.gold-400}"
    pressed: "{colors.gold-600}"
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.paper-50}"
    border: "1px solid {colors.hairline-on-dark}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "16px 32px"
    hover: "border {colors.gold-500}"
  eyebrow:
    textColor: "{colors.gold-500}"
    typography: "{typography.eyebrow}"
  value-card:
    backgroundColor: "{colors.paper-50}"
    textColor: "{colors.ink-900}"
    border: "1px solid {colors.paper-200}"
    rounded: "{rounded.sm}"
    padding: "32px"
  category-panel:
    backgroundColor: "{colors.ink-800}"
    textColor: "{colors.paper-50}"
    border: "1px solid {colors.hairline-on-dark}"
    rounded: "{rounded.sm}"
    padding: "40px"
  text-input:
    backgroundColor: transparent
    textColor: "{colors.paper-50}"
    border: "none; bottom 1px solid {colors.hairline-on-dark}"
    rounded: "{rounded.none}"
    height: 56px
    focus: "bottom border {colors.gold-500}, 2px gold outline with offset"
  toast:
    backgroundColor: "{colors.ink-800}"
    textColor: "{colors.paper-50}"
    border: "1px solid {colors.hairline-on-dark}; left bar 3px {colors.gold-500}"
    rounded: "{rounded.sm}"
    padding: "16px 20px"
  footer:
    backgroundColor: "{colors.ink-950}"
    textColor: "{colors.paper-100}"
    border: "top 1px solid {colors.hairline-on-dark}"
    padding: "clamp(4rem, 8vw, 8rem) 24px 32px"
---

# SK AURUM Design System

Source of truth for the brief is `SK_AURUM_CLAUDE_CODE_PROMPT.md` (sections 1 to 5). Where this file and the brief disagree, the brief wins. Reference reasoning and deliberate overrides are in `docs/DESIGN_PRINCIPLES.md`. Tokens are CSS variables and Tailwind theme entries; components never hard-code hex values, font names or easings.

## Overview

| Aspect     | Decision                                                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Mood       | Cinematic, editorial, confident, modern-Indian. Premium but approachable: the tagline promises affordable.                           |
| Canvas     | Near-black ink-900, not flat pure black. ink-800 for raised surfaces, ink-950 for preloader and footer.                              |
| Accent     | Gold only, about 10% of any viewport. No second accent colour.                                                                       |
| Rhythm     | 80% dark sections, 1 to 2 ivory (paper-100) sections for breathing room (Why Choose SK AURUM, Careers).                              |
| Imagery    | Generated gold-on-black plates plus a category icon and subtle grain until real photography arrives. No stock, no real brands.       |
| Depth      | Hairlines, grain and layered plates. No shadow tiers.                                                                                |
| Anti-goals | Purple gradients, SaaS card grids, handshake imagery, system fonts, cluttered carousels, autoplay audio, motion that blocks reading. |
| Resilience | Every page is complete and readable with no JavaScript and under reduced motion. Motion only adds.                                   |

## Colors

| Token     | Hex     | Usage                                                        |
| --------- | ------- | ------------------------------------------------------------ |
| ink-950   | #050505 | Preloader, footer, deepest wells                             |
| ink-900   | #0A0A0A | Primary page background                                      |
| ink-800   | #121212 | Raised surfaces, cards, toasts                               |
| ink-700   | #1C1C1C | Borders and dividers on dark                                 |
| ink-500   | #6B6B6B | Muted text on dark (non-essential, large or supporting only) |
| gold-300  | #F1DC9A | Highlight, shine stop                                        |
| gold-400  | #E3C463 | Hover                                                        |
| gold-500  | #D4AF37 | Primary gold                                                 |
| gold-600  | #B8932A | Pressed, deeper gold                                         |
| gold-700  | #8C6D1F | Gold on ivory                                                |
| paper-50  | #FFFFFF | Primary text on dark                                         |
| paper-100 | #F7F4EC | Warm ivory, light sections, secondary text on dark           |
| paper-200 | #E9E4D6 | Borders on light sections                                    |

Signature gradient (see front matter): text fills for key words, hairlines, button borders, shine sweeps.

| Contrast rule        | Requirement                                                                                               |
| -------------------- | --------------------------------------------------------------------------------------------------------- |
| Body text on ink-900 | paper-50 or paper-100 only (above 15:1)                                                                   |
| Gold text on dark    | 18px+ bold or 24px+ only. Never gold body copy.                                                           |
| Gold on ivory        | gold-700, and still only at 18px+ bold or 24px+. Otherwise use ink-900 text with a gold-700 rule or icon. |
| ink-500 text         | Large or decorative only; never the sole carrier of required information                                  |
| Verification         | Every foreground/background pair is checked by the automated contrast test in CI (brief section 13)       |
| Colour alone         | Never conveys state or meaning; pair with text, icon or shape                                             |

## Typography

| Role                 | Family                                                     | Size                                                                           | Notes                                                                |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Hero H1              | Cormorant Garamond (Playfair Display fallback if too thin) | clamp(3rem, 9vw, 9rem)                                                         | Leading 0.95 to 1.05, tracking -0.02em, regular with italic emphasis |
| Display XL / LG / MD | Cormorant Garamond                                         | clamp(2.5rem,6vw,6rem) / clamp(2rem,4vw,3.75rem) / clamp(1.5rem,2.5vw,2.25rem) | Section headings, statements                                         |
| Body                 | Inter (Manrope fallback)                                   | 16 to 18px, leading 1.6                                                        | paper-50 / paper-100 on dark                                         |
| Eyebrow / label      | Inter uppercase                                            | 11 to 12px, tracking 0.24em                                                    | Gold. Wide-tracked uppercase labels are a brand signature.           |
| Button               | Inter uppercase                                            | 13px, tracking 0.14em, 600                                                     | Verb plus object                                                     |
| Numerals             | Inter tabular figures                                      | inherit                                                                        | Index numbers 01 to 08, phone number, dates                          |

Rules: two families maximum, self-hosted through `next/font`, `font-display: swap` with size-adjusted fallback to hold CLS under 0.05. Italics for emphasis only (one word per heading). Sentence case headings; uppercase reserved for eyebrows, buttons and the SK AURUM wordmark. Every heading contains a noun.

## Layout

| Item              | Value                                                                              |
| ----------------- | ---------------------------------------------------------------------------------- |
| Grid              | 12 columns, 24px gutters (16px under 768)                                          |
| Max content width | 1280px                                                                             |
| Hero bleed        | Up to 1600px, full-viewport height                                                 |
| Section padding   | clamp(6rem, 12vw, 12rem) vertical; 120px+ at desktop                               |
| Spacing base      | 8px (scale in front matter)                                                        |
| Breakpoints       | 360, 480, 768, 1024, 1280, 1536                                                    |
| Edges             | Equal left and right content edges on every section                                |
| Rhythm            | 80% dark, 20% ivory; alternate to give contrast, never two ivory sections in a row |
| Line length       | 60 to 72 characters for body copy                                                  |

## Elevation & Depth

| Layer            | Treatment                                                                                       |
| ---------------- | ----------------------------------------------------------------------------------------------- |
| Resting surfaces | ink-800 on ink-900 with a 1px hairline at 8 to 12% white. No box-shadow.                        |
| Dividers         | Hairline, or the gold gradient at 1px for featured breaks                                       |
| Interaction      | Gold glow only on hover, focus and press (box-shadow in gold at low alpha, 200 to 300ms)        |
| Grain            | SVG or tiny PNG noise, 3 to 5% opacity, on dark sections; animation paused under reduced motion |
| Plates           | Generated gold-on-black gradient plates with a category icon are the only "photography" depth   |
| Header glass     | Blurred ink-900 at about 72% with a gold hairline once scrolled                                 |

## Shapes

| Element                        | Radius                                             |
| ------------------------------ | -------------------------------------------------- |
| Cards, panels, buttons, toasts | 2px (4px maximum)                                  |
| Inputs                         | 0 (underline only)                                 |
| Tags and chips                 | Pill, small only                                   |
| Monogram                       | Gold ring (circle) in the SVG placeholder wordmark |

## Components

All components from brief section 6.4, each with a documented demo.

| Component                | Look and behaviour                                                                                                                                                               |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preloader                | ink-950 screen, gold SK ring strokes on, AURUM letters rise, hairline progress, curtain split reveals the hero. Once per session, max 2.2s, skippable, never hides LCP text.     |
| CustomCursor             | Gold dot with trailing ring; ring grows with "View" on product cards, shrinks on text, magnetises on buttons. Fine pointer only.                                                 |
| ScrollProgress           | 2px gold line fixed at the top, scaleX driven by scroll.                                                                                                                         |
| Header                   | Transparent over hero, blurred glass with gold hairline after scroll; hides on scroll down, returns on scroll up. Primary nav: Home, About, Products, Contact.                   |
| MenuOverlay              | Full-screen ink-950 panel; links rise from clipped lines; gold index numbers 01 to 08; contact details at the foot; Escape closes; focus trapped and returned.                   |
| Footer                   | ink-950 with oversized SK AURUM wordmark rising on scroll, link columns, socials (hidden if empty), copyright, back to top.                                                      |
| SmoothScrollProvider     | Lenis at lerp about 0.08 feeding the GSAP ticker; off for touch and reduced motion.                                                                                              |
| PageTransition           | Gold-edged curtain or fade-slide between routes; scroll restored; focus moves to the h1.                                                                                         |
| SplitTextReveal          | Word-by-word masked slide-up for headings; falls back to a single opacity fade.                                                                                                  |
| ScrubbedParagraph        | Words move from 20% to 100% opacity with scroll; static full opacity when reduced.                                                                                               |
| Marquee                  | Brand words in alternating outlined and filled type; speed follows scroll velocity; static wrapped line when reduced.                                                            |
| MagneticButton           | Primary CTA drifts toward the cursor within a radius, eased return. Fine pointer only.                                                                                           |
| GoldButton               | Gold fill (button-primary); fill sweeps in on hover, 0.98 press scale. Ghost variant for secondary.                                                                              |
| GoldGradientText         | Gradient fill for one key word; slow shimmer sweep; flat gold-500 when reduced.                                                                                                  |
| SpotlightCard            | Radial gold glow follows the cursor inside the card through CSS variables; hairline brightens.                                                                                   |
| TiltCard                 | 3D tilt capped at 6 degrees with a moving specular gold highlight. Fine pointer only.                                                                                            |
| CategoryPanel            | ink-800 panel with oversized index, name, one-line description, icon, gold "Explore" arrow, parallax inner layers.                                                               |
| HorizontalScrollGallery  | Desktop: six panels slide horizontally while pinned. Mobile and reduced motion: vertical stack or snap carousel.                                                                 |
| ValueCard                | Ivory section card with stroke-drawn icon, title; staggered entrance; no counters.                                                                                               |
| Timeline                 | Future plans as aspirations ("We aim to..."); gold progress line scrubbed by scroll; nodes ignite as reached.                                                                    |
| ImageReveal              | Blur-up to sharp, plus clip-path mask reveal; plain image when reduced.                                                                                                          |
| Lightbox                 | Keyboard accessible, swipe on mobile, shared-element transition from thumbnail, focus trapped.                                                                                   |
| FloatingWhatsApp         | Fixed round gold-ringed button on all pages; soft pulse stops after 3 cycles; 44px+ target.                                                                                      |
| ContactTiles             | Four large tiles (Call, Email, WhatsApp, Form) with hairline borders and gold hover.                                                                                             |
| ContactForm              | Underline-only fields, floating labels, gold focus underline, inline validation, honeypot, animated gold check on success.                                                       |
| CareersInterestForm      | Same field style on ivory; honest "Current openings will be announced here" state.                                                                                               |
| Toast                    | ink-800 with 3px gold left bar, slides in bottom right, polite live region.                                                                                                      |
| Skeleton                 | Dark shimmer blocks matching final layout.                                                                                                                                       |
| TableOfContents          | Sticky list on Privacy Policy with active-section highlight.                                                                                                                     |
| Particles / HeroBackdrop | Lazy gold particle field or blurred gold orbs with subtle mouse parallax; CSS radial gradients on low-power devices (`hardwareConcurrency <= 4` or `saveData`) and when reduced. |
| SignatureSVG             | Founder name "Sumanth Kumar M" drawn as a stroke; static drawn state when reduced.                                                                                               |

## Motion

Purpose first: every effect below states what it communicates. Content is complete with no JS and under reduced motion; motion only adds. Animate `transform`, `opacity` and `clip-path` only. Hover, tilt and magnet run only under `(hover: hover) and (pointer: fine)`.

| Token                      | Value                                                                                               |
| -------------------------- | --------------------------------------------------------------------------------------------------- |
| Easing (CSS)               | cubic-bezier(0.22, 1, 0.36, 1)                                                                      |
| Easing (GSAP)              | power3.out                                                                                          |
| Overshoot, bounce, elastic | Never                                                                                               |
| Entrance                   | 600 to 900ms                                                                                        |
| Hero entrance              | About 1.1s total, once per visit                                                                    |
| Hover / press              | 200 to 300ms (150ms minimum)                                                                        |
| Stagger                    | 40 to 90ms                                                                                          |
| Scroll scrub               | Linear to scroll position, no added easing                                                          |
| Ownership                  | GSAP: scroll-linked and timelines. Framer Motion: mount, layout, routes. Lenis: smooth scroll only. |

| ID  | Effect                                                                                                                                   | Purpose                          | Reduced-motion replacement                                        |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------- | ----------------------------------------------------------------- |
| G1  | Lenis smooth scroll, lerp about 0.08                                                                                                     | Cinematic scroll feel            | Disabled; native scroll. Also off on touch.                       |
| G2  | Branded preloader                                                                                                                        | Brand moment while assets settle | Skipped; hero shown at once                                       |
| G3  | Custom cursor                                                                                                                            | Signals interactivity            | Not rendered; native cursor                                       |
| G4  | Page transitions                                                                                                                         | Continuity between routes        | 200ms opacity fade; focus still moves to h1                       |
| G5  | Scroll progress line                                                                                                                     | Position cue                     | Static, updates without easing                                    |
| G6  | Film grain                                                                                                                               | Depth on dark                    | Static grain, no animation                                        |
| G7  | Sticky header hide/reveal                                                                                                                | Space for content, nav on demand | Always visible, background switch only                            |
| G8  | Menu overlay stagger                                                                                                                     | Orientation, ceremony            | All links visible with an opacity fade                            |
| G9  | Magnetic buttons                                                                                                                         | Invites the click                | Disabled; normal button                                           |
| G10 | Link underline draw                                                                                                                      | Hover feedback                   | Instant underline                                                 |
| H1  | Hero word reveal, shimmer, backdrop, scroll cue                                                                                          | First impression                 | Headline and CTAs visible at once; backdrop gradient only         |
| H2  | Brand marquee                                                                                                                            | Brand values rhythm              | Static wrapped line of the same words                             |
| H3  | Scrubbed paragraph                                                                                                                       | Guides reading                   | Full opacity paragraph                                            |
| H4  | Pinned horizontal gallery, tilt                                                                                                          | Showcase six categories          | Vertical stack, no tilt                                           |
| H5  | Value cards stagger, icon draw                                                                                                           | Five reasons, one by one         | Cards visible, icons drawn                                        |
| H6  | Vision and Mission line draw, clip reveals                                                                                               | Pairs the two statements         | Both statements visible; line static                              |
| H7  | Timeline scrub                                                                                                                           | Shows aspirations in order       | Static timeline, all nodes lit                                    |
| H8  | Closing CTA sweep, WhatsApp pulse (3 cycles)                                                                                             | Directs to contact               | Static; no pulse                                                  |
| H9  | Footer wordmark rise                                                                                                                     | Sign-off                         | Wordmark visible                                                  |
| 5.3 | Page effects: image mask reveal, FLIP filter, lightbox shared element, character reveal, corner bracket draw, signature draw, form check | Page-specific feedback           | Opacity fades or final state shown                                |
| 5.4 | Button fill sweep, 0.98 press, spotlight card, toast slide, skeleton shimmer, image blur-up                                              | Micro feedback                   | Fill swaps instantly, spotlight off, toast fades, skeleton static |

Budget: Lighthouse mobile Performance 90+, Accessibility 95+, Best Practices 95+, SEO 95+; LCP under 2.5s, CLS under 0.05, INP under 200ms. `will-change` only during animation. ScrollTriggers killed on unmount and refreshed on route change and font load.

## Voice & Copy

| Rule              | Detail                                                                                                     |
| ----------------- | ---------------------------------------------------------------------------------------------------------- |
| Approved copy     | Brief section 2.3 is used verbatim; light edits for flow only, meaning unchanged                           |
| No invented facts | No stats, addresses, testimonials, prices, roles, awards, years or counts. No stat strips.                 |
| Placeholders      | Honest neutral states ("Current openings will be announced here"); social links hidden if empty            |
| Company name      | "SK AURUM" with no Private Limited suffix until incorporation (`companySuffix` flag)                       |
| Future plans      | Always aspirations ("We aim to..."), never achievements                                                    |
| Buttons           | Verb plus object ("Explore our products", "Contact us")                                                    |
| Headings          | A noun in every heading                                                                                    |
| Banned filler     | seamless, elevate, unlock, world-class, cutting-edge, game-changing, next-level, revolutionary and similar |
| Language          | English (India); prices not shown                                                                          |

## Do's and Don'ts

| Do                                                       | Don't                                          |
| -------------------------------------------------------- | ---------------------------------------------- |
| Keep gold to about 10% of a viewport                     | Fill large surfaces with gold                  |
| Use gold-700 for gold on ivory                           | Put gold-500 on ivory                          |
| Use hairlines and grain for depth                        | Add shadow tiers or heavy drop shadows         |
| Keep corners 0 to 4px                                    | Round cards or buttons beyond 4px              |
| One easing family, no overshoot                          | Mix easings or bounce                          |
| Underline-only form fields                               | Boxed inputs or placeholder-as-label           |
| One button style and one underline style per page        | Introduce a third style variant                |
| Cap tilt at 6 degrees, fine pointer only                 | Tilt on touch, or exaggerate                   |
| Use generated gold plates                                | Use stock photos or real-brand imagery         |
| Show honest empty states                                 | Invent roles, stats, addresses or testimonials |
| Show a visible focus ring (gold 2px, offset)             | Remove outlines                                |
| Provide a reduced-motion path for every motion component | Hide content until JS animates it in           |

## Responsive Behavior

| Range        | Behaviour                                                                                      |
| ------------ | ---------------------------------------------------------------------------------------------- |
| 360 to 479   | Single column; 16px gutters; hero H1 at clamp floor; CTAs stack full width; 44px touch targets |
| 480 to 767   | Single column; category panels as snap carousel or vertical stack                              |
| 768 to 1023  | Two columns where useful; header collapses to menu button                                      |
| 1024 to 1279 | Full 12-column grid; pinned horizontal gallery enabled                                         |
| 1280 to 1535 | 1280px content width; hero bleed                                                               |
| 1536 and up  | Hero bleeds to 1600px; content stays at 1280px                                                 |

| Capability                                         | Behaviour                                                                                                  |
| -------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Touch / no hover                                   | No cursor, magnet, tilt or spotlight; Lenis off; tap states use the same colour change without translation |
| `prefers-reduced-motion`                           | Replacements from the Motion table                                                                         |
| Low power (`hardwareConcurrency <= 4`, `saveData`) | CSS gradient backdrop in place of canvas; marquee velocity reactivity off                                  |
| Text scaling to 200%                               | Layout reflows without clipping or horizontal scroll                                                       |
| No JavaScript                                      | Full content, links and forms' native fallbacks remain usable                                              |
