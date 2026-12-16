---
version: alpha
name: SK AURUM design system
description: "An all-white editorial luxury brand showcase for an Indian consumer products brand. White canvas (paper-50) alternating with warm ivory (paper-100), oversized black serif type and hairline rules, and a single accent, gold, used like jewellery: bright gold for lines, fills and icons, deep gold for any gold text. Cormorant Garamond display over Inter body. Sharp 0 to 4px corners, hairlines instead of shadows, generous 120px+ section rhythm, generated ivory-and-champagne plates as the only imagery until real photography is supplied. Black is only ever text and thin lines. Motion is intentional, one easing family, and only ever adds to content that is already complete and readable."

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
  gold-650: "#A0801F"
  gold-700: "#8C6D1F"
  gold-800: "#6E5418"
  paper-50: "#FFFFFF"
  paper-100: "#F7F4EC"
  paper-200: "#E9E4D6"
  gold-gradient: "linear-gradient(135deg, #8C6D1F 0%, #D4AF37 35%, #F1DC9A 50%, #D4AF37 65%, #8C6D1F 100%)" # fills and lines only, never text
  gold-gradient-text: "linear-gradient(135deg, #6E5418 0%, #8C6D1F 25%, #A0801F 50%, #8C6D1F 75%, #6E5418 100%)"
  hairline: "rgba(10,10,10,0.10)"
  hairline-strong: "rgba(10,10,10,0.18)"
  paper-border: "#E9E4D6"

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
    backgroundColor: "transparent over hero; rgba(255,255,255,0.80) + backdrop-blur once scrolled"
    textColor: "{colors.ink-900}"
    border: "none on top; 1px solid gold-500 at 40% when scrolled"
    height: 72px
  button-primary:
    backgroundColor: "{colors.gold-500}"
    textColor: "{colors.ink-900}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "16px 32px"
    hover: "sweep to {colors.gold-400}"
    pressed: "{colors.gold-600}"
  button-ghost:
    backgroundColor: transparent
    textColor: "{colors.ink-900}"
    border: "1px solid {colors.ink-900}"
    typography: "{typography.button}"
    rounded: "{rounded.sm}"
    padding: "16px 32px"
    hover: "sweep fill {colors.gold-300}; border {colors.gold-500}"
  eyebrow:
    textColor: "{colors.gold-800}"
    typography: "{typography.eyebrow}"
  value-card:
    backgroundColor: "{colors.paper-50}"
    textColor: "{colors.ink-900}"
    border: "1px solid {colors.paper-200}"
    rounded: "{rounded.sm}"
    padding: "32px"
  category-panel:
    backgroundColor: "{colors.paper-50}"
    textColor: "{colors.ink-900}"
    border: "1px solid {colors.hairline}; hover {colors.gold-500}"
    rounded: "{rounded.sm}"
    padding: "40px"
  text-input:
    backgroundColor: transparent
    textColor: "{colors.ink-900}"
    border: "none; bottom 1px solid {colors.ink-500}"
    rounded: "{rounded.none}"
    height: 56px
    focus: "bottom border {colors.gold-700}, 2px gold-700 outline with offset"
  toast:
    backgroundColor: "{colors.paper-50}"
    textColor: "{colors.ink-900}"
    border: "1px solid {colors.hairline}; left bar 3px {colors.gold-500}; soft warm shadow"
    rounded: "{rounded.sm}"
    padding: "16px 20px"
  footer:
    backgroundColor: "{colors.paper-100}"
    textColor: "{colors.ink-900}"
    border: "top 1px solid gold-500 at 40%"
    padding: "clamp(4rem, 8vw, 8rem) 24px 32px"
---

# SK AURUM Design System

Source of truth for the brief is `SK_AURUM_CLAUDE_CODE_PROMPT.md` (sections 1 to 5). Where this file and the brief disagree, the brief wins. Reference reasoning and deliberate overrides are in `docs/DESIGN_PRINCIPLES.md`. Tokens are CSS variables and Tailwind theme entries; components never hard-code hex values, font names or easings.

## Overview

Amendment 1 of the brief (2026-12-16, client requirement) makes white the primary colour. The system is now a light editorial one: think high-end fashion and jewellery pages, with vast white space, oversized black serif, hairline rules and gold used like a jeweller's accent.

| Aspect     | Decision                                                                                                                                                   |
| ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mood       | Editorial, confident, modern-Indian, quietly luxurious. Premium but approachable: the tagline promises affordable.                                         |
| Canvas     | White paper-50 everywhere, alternating with warm ivory paper-100 for rhythm. No black sections, panels or fills.                                           |
| Black      | ink-900 as text and thin lines only (hairlines, rules, outlines, the cursor dot).                                                                          |
| Accent     | Gold only, about 10% of any viewport: bright gold for lines, rules, button fills and decorative icons; deep gold (700 and darker) for any gold text.       |
| Rhythm     | White and ivory sections alternate; never two ivory sections in a row.                                                                                     |
| Imagery    | Generated ivory-to-champagne plates with a deep-gold category icon and a hairline gold frame until real photography arrives. No stock, no real brands.     |
| Depth      | Hairlines first, tonal ivory steps, very soft warm shadows only on floating items (toast, WhatsApp button). Grain only as a faint tooth on ivory sections. |
| Anti-goals | Purple gradients, SaaS card grids, handshake imagery, system fonts, cluttered carousels, autoplay audio, motion that blocks reading, black fills.          |
| Resilience | Every page is complete and readable with no JavaScript and under reduced motion. Motion only adds.                                                         |

## Colors

| Token                      | Hex                       | Role                                                                                  |
| -------------------------- | ------------------------- | ------------------------------------------------------------------------------------- |
| paper-50                   | #FFFFFF                   | Primary canvas                                                                        |
| paper-100                  | #F7F4EC                   | Warm ivory: alternate sections, footer, menu overlay, plate base                      |
| paper-200                  | #E9E4D6                   | Light borders, skeleton base. Not a text background for ink-500 (4.20:1)              |
| ink-900                    | #0A0A0A                   | Headings, body text, ghost button border, hairlines, cursor dot                       |
| ink-500                    | #6B6B6B                   | Secondary text, input underline (3:1 boundary)                                        |
| ink-950, ink-800, ink-700  | #050505, #121212, #1C1C1C | Kept for token compatibility. Never used as fills in the light theme.                 |
| gold-300                   | #F1DC9A                   | Selection background, ghost-button sweep, plate and spotlight glow tints              |
| gold-400                   | #E3C463                   | Primary-button hover sweep, WhatsApp pulse ring                                       |
| gold-500                   | #D4AF37                   | Primary gold: button fill, rules, borders, progress line, decorative icon strokes     |
| gold-600                   | #B8932A                   | Pressed fill, cursor ring                                                             |
| gold-650                   | #A0801F                   | Middle stop of the text gradient only                                                 |
| gold-700                   | #8C6D1F                   | Gold text on white at any size, on ivory at 24px+; focus ring; category icons         |
| gold-800                   | #6E5418                   | Small gold text (eyebrows, index numbers) on white or ivory                           |
| hairline / hairline-strong | ink at 10% / 18%          | Decorative dividers on white and ivory. Interactive boundaries use ink-500 or darker. |

Gradients: `gold-gradient` (bright, 700 to 300) is for non-text fills and lines. `gold-gradient-text` (800, 700, 650, 700, 800) is for display text such as "Lifestyle"; every stop is at least 3:1 on white and ivory, so the slow shimmer never dips below the threshold.

Measured contrast (WCAG 2.x), enforced by `frontend/src/styles/contrast.test.ts`, which reads the hex values from `globals.css`:

| Foreground | Background | Ratio | Threshold | Use                                      |
| ---------- | ---------- | ----- | --------- | ---------------------------------------- |
| ink-900    | paper-50   | 19.80 | 4.5       | Headings, body on white                  |
| ink-900    | paper-100  | 18.01 | 4.5       | Headings, body on ivory                  |
| ink-900    | gold-500   | 9.42  | 4.5       | Primary button label                     |
| ink-900    | gold-400   | 11.64 | 4.5       | Button label on hover sweep              |
| ink-500    | paper-50   | 5.33  | 4.5       | Secondary text on white                  |
| ink-500    | paper-100  | 4.85  | 4.5       | Secondary text on ivory                  |
| gold-800   | paper-50   | 7.13  | 4.5       | Eyebrows, small gold text on white       |
| gold-800   | paper-100  | 6.49  | 4.5       | Eyebrows, index numbers on ivory         |
| gold-700   | paper-50   | 4.86  | 4.5       | Gold text on white, focus ring           |
| gold-700   | paper-100  | 4.42  | 3         | Gold text on ivory, 24px+ only           |
| gold-650   | paper-50   | 3.75  | 3         | Gradient mid stop on white, display only |
| gold-650   | paper-100  | 3.41  | 3         | Gradient mid stop on ivory, display only |
| gold-500   | paper-50   | 2.10  | n/a       | Never text; lines and fills only         |

| Contrast rule       | Requirement                                                                                                         |
| ------------------- | ------------------------------------------------------------------------------------------------------------------- |
| Body text           | ink-900 (or ink-500 for secondary). Never gold body copy.                                                           |
| Gold text           | gold-800 for small text; gold-700 on white at any size, on ivory at 24px+ only; gradient text is display size only. |
| Bright gold         | gold-300 to gold-600 is never a text colour. A guardrail test fails the build if `text-gold-300..600` appears.      |
| Focus indicator     | 2px gold-700 outline, 3px offset (4.86:1 on white)                                                                  |
| Decorative graphics | Purely decorative gold-500 strokes (rules, preloader ring, separators) sit beside text and carry no information.    |
| Colour alone        | Never conveys state or meaning; pair with text, icon or shape                                                       |
| Verification        | `contrast.test.ts` runs in CI (brief 4.2)                                                                           |

## Typography

| Role                 | Family                                                     | Size                                                                           | Notes                                                                |
| -------------------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------- |
| Hero H1              | Cormorant Garamond (Playfair Display fallback if too thin) | clamp(3rem, 9vw, 9rem)                                                         | Leading 0.95 to 1.05, tracking -0.02em, regular with italic emphasis |
| Display XL / LG / MD | Cormorant Garamond                                         | clamp(2.5rem,6vw,6rem) / clamp(2rem,4vw,3.75rem) / clamp(1.5rem,2.5vw,2.25rem) | Section headings, statements                                         |
| Body                 | Inter (Manrope fallback)                                   | 16 to 18px, leading 1.6                                                        | paper-50 / paper-100 on dark                                         |
| Eyebrow / label      | Inter uppercase                                            | 11 to 12px, tracking 0.24em                                                    | gold-800. Wide-tracked uppercase labels are a brand signature.       |
| Button               | Inter uppercase                                            | 13px, tracking 0.14em, 600                                                     | Verb plus object                                                     |
| Numerals             | Inter tabular figures                                      | inherit                                                                        | Index numbers 01 to 08, phone number, dates                          |

Rules: two families maximum, self-hosted through `next/font`, `font-display: swap` with size-adjusted fallback to hold CLS under 0.05. Italics for emphasis only (one word per heading). Sentence case headings; uppercase reserved for eyebrows, buttons and the SK AURUM wordmark. Every heading contains a noun.

## Layout

| Item              | Value                                                        |
| ----------------- | ------------------------------------------------------------ |
| Grid              | 12 columns, 24px gutters (16px under 768)                    |
| Max content width | 1280px                                                       |
| Hero bleed        | Up to 1600px, full-viewport height                           |
| Section padding   | clamp(6rem, 12vw, 12rem) vertical; 120px+ at desktop         |
| Spacing base      | 8px (scale in front matter)                                  |
| Breakpoints       | 360, 480, 768, 1024, 1280, 1536                              |
| Edges             | Equal left and right content edges on every section          |
| Rhythm            | White and ivory alternate; never two ivory sections in a row |
| Line length       | 60 to 72 characters for body copy                            |

## Elevation & Depth

| Layer            | Treatment                                                                                                                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Resting surfaces | White cards on white or ivory with a 1px hairline (ink 10%). No heavy drop shadows.                                                                                |
| Dividers         | Hairline, or a 1px gold-500 rule for featured breaks                                                                                                               |
| Interaction      | Border brightens to gold-500; a soft champagne glow (gold-300, low alpha) follows the cursor inside spotlight cards; 200 to 300ms                                  |
| Shadow           | Only on floating items (toast, WhatsApp button): very soft, warm (gold-700 at about 30%), large blur, negative spread                                              |
| Paper tooth      | `surface-ivory`: a static noise at about 2% on ivory sections only. Never on white, never animated, never behind dense text.                                       |
| Plates           | Generated ivory-to-champagne plates with a hairline gold-500 frame and a gold-700 category icon are the only "photography" depth                                   |
| Tilt highlight   | A light specular sheen (white and a trace of gold-300), never a dark shadow                                                                                        |
| Header           | Transparent over hero, white glass (80%) with gold hairline after scroll; hides on scroll down, returns on scroll up. Primary nav: Home, About, Products, Contact. |

## Shapes

| Element                        | Radius                                                           |
| ------------------------------ | ---------------------------------------------------------------- |
| Cards, panels, buttons, toasts | 2px (4px maximum)                                                |
| Inputs                         | 0 (underline only)                                               |
| Tags and chips                 | Pill, small only                                                 |
| Monogram                       | Gold ring (circle) with ink "SK" in the SVG placeholder wordmark |

## Components

All components from brief section 6.4, each with a documented demo.

| Component                | Look and behaviour                                                                                                                                                                                                          |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Preloader                | White screen, gold SK ring strokes on, ink AURUM letters rise, gold hairline progress, curtain split (white and ivory panels) reveals the hero. Once per session, max 2.2s, skippable, never hides LCP text.                |
| CustomCursor             | Ink dot with a trailing gold-600 ring; the ring grows with a white fill and ink "View" on product cards, shrinks on text, magnetises on buttons. Fine pointer only.                                                         |
| ScrollProgress           | 2px gold line fixed at the top, scaleX driven by scroll.                                                                                                                                                                    |
| Header                   | Transparent over hero, blurred glass with gold hairline after scroll; hides on scroll down, returns on scroll up. Primary nav: Home, About, Products, Contact.                                                              |
| MenuOverlay              | Full-screen ivory panel; large ink serif links rise from clipped lines; gold-800 index numbers 01 to 08; hairline separators; contact actions with hairline borders at the foot; Escape closes; focus trapped and returned. |
| Footer                   | Ivory with an oversized outlined (ink hairline) SK AURUM wordmark rising on scroll, link columns with gold-800 headings, socials (hidden if empty), copyright, back to top.                                                 |
| SmoothScrollProvider     | Lenis at lerp about 0.08 feeding the GSAP ticker; off for touch and reduced motion.                                                                                                                                         |
| PageTransition           | Gold-edged curtain or fade-slide between routes; scroll restored; focus moves to the h1.                                                                                                                                    |
| SplitTextReveal          | Word-by-word masked slide-up for headings; falls back to a single opacity fade.                                                                                                                                             |
| ScrubbedParagraph        | Words move from 20% to 100% opacity with scroll; static full opacity when reduced.                                                                                                                                          |
| Marquee                  | Brand words alternating ink-filled and ink-outlined type with gold diamond separators; speed follows scroll velocity; static wrapped line when reduced.                                                                     |
| MagneticButton           | Primary CTA drifts toward the cursor within a radius, eased return. Fine pointer only.                                                                                                                                      |
| GoldButton               | Gold-500 fill with ink text; fill sweeps to gold-400 on hover, 0.98 press scale. Ghost variant: ink hairline border, gold-300 sweep. No black-filled buttons.                                                               |
| GoldGradientText         | Deep-gold gradient (gold-800 to gold-650) for one key display word; slow shimmer; flat gold-700 when reduced.                                                                                                               |
| SpotlightCard            | White card, hairline border; a soft champagne glow follows the cursor via CSS variables; border brightens to gold-500.                                                                                                      |
| TiltCard                 | 3D tilt capped at 6 degrees with a moving soft specular sheen. Fine pointer only.                                                                                                                                           |
| CategoryPanel            | White or ivory panel with oversized index, name, one-line description, icon, gold "Explore" arrow, parallax inner layers.                                                                                                   |
| HorizontalScrollGallery  | Desktop: six panels slide horizontally while pinned. Mobile and reduced motion: vertical stack or snap carousel.                                                                                                            |
| ValueCard                | Ivory section card with stroke-drawn icon, title; staggered entrance; no counters.                                                                                                                                          |
| Timeline                 | Future plans as aspirations ("We aim to..."); gold progress line scrubbed by scroll; nodes ignite as reached.                                                                                                               |
| ImageReveal              | Blur-up to sharp, plus clip-path mask reveal; plain image when reduced.                                                                                                                                                     |
| Lightbox                 | Keyboard accessible, swipe on mobile, shared-element transition from thumbnail, focus trapped.                                                                                                                              |
| FloatingWhatsApp         | Fixed round white button, gold-500 hairline, gold-700 icon, soft warm shadow; gold pulse ring stops after 3 cycles; 44px+ target.                                                                                           |
| ContactTiles             | Four large tiles (Call, Email, WhatsApp, Form) with hairline borders and gold hover.                                                                                                                                        |
| ContactForm              | Underline-only fields, floating labels, gold focus underline, inline validation, honeypot, animated gold check on success.                                                                                                  |
| CareersInterestForm      | Same field style on ivory; honest "Current openings will be announced here" state.                                                                                                                                          |
| Toast                    | White with hairline border, soft warm shadow and a 3px gold left bar, slides in bottom right, polite live region.                                                                                                           |
| Skeleton                 | Light shimmer blocks (paper-200) matching final layout.                                                                                                                                                                     |
| TableOfContents          | Sticky list on Privacy Policy with active-section highlight.                                                                                                                                                                |
| Particles / HeroBackdrop | Lazy gold particle field or blurred gold orbs with subtle mouse parallax; CSS radial gradients on low-power devices (`hardwareConcurrency <= 4` or `saveData`) and when reduced.                                            |
| SignatureSVG             | Founder name "Sumanth Kumar M" drawn as a stroke; static drawn state when reduced.                                                                                                                                          |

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
| G6  | Paper tooth on ivory sections (static; the animated film grain was dropped on white)                                                     | Warmth on ivory                  | Same (static)                                                     |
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

| Do                                                       | Don't                                             |
| -------------------------------------------------------- | ------------------------------------------------- |
| Keep gold to about 10% of a viewport                     | Fill large surfaces with gold                     |
| Use gold-800 or gold-700 for any gold text               | Set text in gold-300 to gold-600 (fails on white) |
| Use black only for text and thin lines                   | Add black fills, panels, sections or buttons      |
| Alternate white and ivory sections                       | Stack two ivory sections or add grey bands        |
| Use hairlines and tonal steps for depth                  | Add shadow tiers or heavy grey drop shadows       |
| Keep corners 0 to 4px                                    | Round cards or buttons beyond 4px                 |
| One easing family, no overshoot                          | Mix easings or bounce                             |
| Underline-only form fields (ink-500 underline)           | Boxed inputs or placeholder-as-label              |
| One button style and one underline style per page        | Introduce a third style variant                   |
| Cap tilt at 6 degrees, fine pointer only                 | Tilt on touch, or exaggerate                      |
| Use generated ivory-and-champagne plates                 | Use stock photos or real-brand imagery            |
| Show honest empty states                                 | Invent roles, stats, addresses or testimonials    |
| Show a visible focus ring (gold-700 2px, offset)         | Remove outlines, or use bright gold for focus     |
| Provide a reduced-motion path for every motion component | Hide content until JS animates it in              |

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

## Change log

| Date       | Change                                                                                                                                                                                                                                                                           |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2026-12-16 | White primary per client (Amendment 1). Canvas moved from ink-900 to paper-50 with ivory alternation; black limited to text and lines; added gold-650, gold-800 and the text gradient; film grain replaced by an ivory paper tooth; CI contrast test and class guardrails added. |
