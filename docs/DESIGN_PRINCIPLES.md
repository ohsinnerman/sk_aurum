# Design principles: what we studied and how it shaped SK AURUM

Summarised in our own words. Nothing from the reference repositories is copied into this repository. The client brief (`SK_AURUM_CLAUDE_CODE_PROMPT.md`) always wins over the references. The resulting system is in `/DESIGN.md`.

**Update 2026-12-16 (brief Amendment 1, white primary):** the site is now all white. The dark luxury references (Bugatti, Ferrari, Lamborghini) are kept for their discipline, not their canvas: one scarce accent, hairlines, wide-tracked labels, imagery as the only voltage. We apply them as a light editorial system in the spirit of fashion and jewellery pages (YSL, Apple's light bands): white space, oversized black serif, hairline rules, gold used like jewellery. Rows below that mention near-black or grain describe the original decision and are superseded in section (c) and (d).

## References studied

| Repo                               | URL                                                | Commit                                   |
| ---------------------------------- | -------------------------------------------------- | ---------------------------------------- |
| Taste Skill                        | https://github.com/Leonxlnx/taste-skill.git        | 952435f63acece7d2fcb4b4d3c1786c1c43603e0 |
| Awesome Design (awesome-design-md) | https://github.com/VoltAgent/awesome-design-md.git | f263c872e7ca1d41581cfee762df0017ce9018cc |

Taste Skill files read: `skills/taste-skill/SKILL.md`, `references/motion.md`, `system.md`, `layout-v4.md`, `copy.md`, `copy-tells.md`, `perf.md`.

DESIGN.md files studied (chosen as closest to premium luxury, for structure and principles, not branding):

| File                              | Why it was chosen                                                                                       |
| --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `design-md/ysl/DESIGN.md`         | Fashion-luxury restraint; underline-only form fields                                                    |
| `design-md/bugatti/DESIGN.md`     | Austere canvas (reference was near-black), wide-tracked uppercase labels, imagery as the only voltage   |
| `design-md/ferrari/DESIGN.md`     | One scarce accent (reference was on near-black), hairlines, cinematic full-bleed hero, 8px token ladder |
| `design-md/lamborghini/DESIGN.md` | Black stage with a single gold accent, precisely deployed                                               |
| `design-md/apple/DESIGN.md`       | Alternating light and dark bands, chrome that recedes, one interactive colour                           |

## (a) What we took, and (b) how it was applied

| Source                           | Principle taken                                                                                               | Applied to SK AURUM                                                                                 |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Taste Skill, motion              | One easing family, no overshoot                                                                               | Tokens: `cubic-bezier(0.22,1,0.36,1)` in CSS, `power3.out` in GSAP; DESIGN.md Motion table          |
| Taste Skill, motion              | Every motion has a stated purpose                                                                             | "Purpose" column for G1-G10, H1-H9, 5.3, 5.4 in DESIGN.md                                           |
| Taste Skill, motion              | Content readable with no JS and under reduced motion; motion only adds                                        | "Reduced-motion replacement" column; every motion component ships a static path                     |
| Taste Skill, perf                | Animate transform, opacity, clip-path only                                                                    | Motion rule; applies to Marquee, Timeline, HorizontalScrollGallery, ImageReveal                     |
| Taste Skill, motion              | Hero entrance about 1.1s, once per visit                                                                      | HeroBackdrop and SplitTextReveal timeline (H1)                                                      |
| Taste Skill, motion              | Short hovers (150 to 300ms), no bounce                                                                        | Button, link and card hover timings (200 to 300ms)                                                  |
| Taste Skill, motion              | Hover, tilt, magnet only on fine pointers                                                                     | TiltCard, MagneticButton, CustomCursor, SpotlightCard gated by `(hover:hover) and (pointer:fine)`   |
| Taste Skill, system and layout   | One underline style and one button style per page; equal left and right content edges                         | GoldButton (plus ghost variant), G10 underline; Layout table "Edges" rule                           |
| Taste Skill, copy and copy-tells | No invented specifics, no stat strips, banned filler words, verb-plus-object buttons, a noun in every heading | DESIGN.md "Voice & Copy"; value cards and Timeline carry no counters or numbers                     |
| Ferrari                          | One accent used scarcely                                                                                      | Gold at about 10% of a viewport on a white canvas; black only as text and lines                     |
| Ferrari                          | Full-bleed cinematic hero, then tighter body                                                                  | Hero bleed to 1600px; content at 1280px                                                             |
| Ferrari, Apple                   | Explicit spacing ladder; alternating light bands                                                              | 8px scale; white and ivory alternation (Why Choose SK AURUM, Careers on paper-100)                  |
| Bugatti                          | Wide-tracked uppercase labels, imagery as the only depth                                                      | Eyebrow token (0.24em), button text (0.14em); generated plates as the only depth                    |
| YSL                              | Underline-only form fields, minimal chrome                                                                    | `text-input` token; ContactForm and CareersInterestForm                                             |
| Lamborghini                      | Gold as the single accent, deployed precisely                                                                 | gold-500 for CTAs, rules, icons; gold text only in deep gold (700 and darker) so it passes on white |
| All five                         | Sharp corners, hairline borders instead of shadow tiers                                                       | Rounded scale 0 to 4px; hairline ink at 10 to 18%; champagne glow only on interaction               |
| All five                         | DESIGN.md structure (YAML tokens then fixed sections)                                                         | `/DESIGN.md` layout, extended with Motion and Voice & Copy sections                                 |

## (c) Where the brief overrides the references

The Taste Skill is written for varied commercial sites and discourages several effects the client explicitly wants. The brief is the contract; each conflict is kept and contained.

| Taste Skill position                       | Brief requirement                                 | Mitigation                                                                                                                                                          |
| ------------------------------------------ | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Avoid smooth-scroll libraries              | Lenis smooth scroll (G1)                          | Disabled on touch and under reduced motion; lerp about 0.08; only provides scroll, feeds ScrollTrigger; native scroll is the default path                           |
| No magnetic buttons                        | Magnetic CTAs (G9, H8)                            | Fine pointer only; primary CTAs only; small radius with eased return; keyboard focus and click behave as normal buttons                                             |
| No card tilt                               | Tilt on category panels (H4)                      | Capped at 6 degrees; fine pointer only; off under reduced motion                                                                                                    |
| No cursor-following glow                   | Spotlight cards (5.4), custom cursor (G3)         | CSS-variable glow inside the card only; fine pointer only; native cursor restored on touch and reduced motion                                                       |
| No scroll-triggered reveals or staggers    | Scroll choreography H1-H9                         | Content is in the DOM and visible without JS; reveals only add; stagger 40 to 90ms; kill and refresh on route change                                                |
| No marquees                                | Brand marquee (H2)                                | Static wrapped line under reduced motion; words are real text; velocity reactivity off on low-power devices                                                         |
| No loaders or preloaders on non-tech pages | Branded preloader (G2)                            | Once per session (`sessionStorage`); max 2.2s; skippable; never hides LCP text; skipped under reduced motion                                                        |
| Grain and heavy effects on non-tech sites  | Grain and glows (4.2, G6), adapted by Amendment 1 | Dark canvas dropped. Animated grain dropped on white; a static 2% paper tooth on ivory sections only; contrast verified in CI by `contrast.test.ts`                 |
| Real photographs should lead               | No photographs supplied yet (2.6)                 | Generated ivory-to-champagne plates with a gold frame, category icon and faint noise as honest placeholders; swap path documented in `docs/CLIENT_ASSETS_NEEDED.md` |
| Hero reveals kept minimal                  | Word-by-word reveal, shimmer, particles (H1)      | One timeline about 1.1s once per visit; backdrop lazy-loaded and degrades to CSS gradients on low-power devices                                                     |

## (d) We chose NOT to do

| Decision                                                                                   | Reason                                                                                                                                                                                                                     |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| We chose NOT to use animated number counters or stat strips                                | There is no real data to back them, and the brief forbids invented stats. The Why Choose section uses drawn icons and a growing gold line instead.                                                                         |
| We chose NOT to use stock photography or real-brand imagery                                | Honesty and copyright. Product categories show generated ivory-and-champagne plates until the client supplies photographs.                                                                                                 |
| We chose NOT to add a third display font or decorative script beyond the signature SVG     | The two-family limit (Cormorant Garamond and Inter) keeps the type system disciplined and fast; the founder signature is a drawn SVG, not a font.                                                                          |
| We chose NOT to use an autoplay carousel                                                   | The brief lists cluttered carousels as an anti-goal and auto-advancing content harms reading and accessibility. Category panels scroll with the user; mobile uses a user-driven snap carousel.                             |
| We chose NOT to use shadow tiers or large rounded corners                                  | Luxury references rely on hairlines and sharp 0 to 4px corners; depth comes from hairlines, tonal ivory steps and plates.                                                                                                  |
| We chose NOT to use a black or dark canvas (client requirement, replaces "not pure black") | White is the primary colour (Amendment 1). Black appears only as ink-900 text and thin lines; no black fills, panels, sections or buttons. Ivory paper-100 alternates with white for rhythm instead of a dark/light split. |
| We chose NOT to use bright gold for text                                                   | gold-500 is only 2.1:1 on white and fails both 4.5:1 and 3:1. Gold text uses gold-800 (7.13:1) for small text and gold-700 (4.86:1) for larger text; bright gold is reserved for lines, fills and decorative icons.        |
| We chose NOT to keep the animated film grain                                               | Grain reads as dirt on white and softens type. A static 2% paper tooth on ivory sections only gives warmth without hurting crispness.                                                                                      |
| We chose NOT to use black-outlined cursor or shadow effects for depth                      | Depth on white comes from hairlines and very soft warm shadows on floating items only; tilt uses a light specular sheen, never a dark shadow.                                                                              |
| We chose NOT to present future plans as achievements                                       | The company is not yet incorporated; the Timeline uses "We aim to..." aspirations only.                                                                                                                                    |
| We chose NOT to hard-code a Private Limited suffix or a domain                             | Incorporation and domain availability are unverified; both are config-driven.                                                                                                                                              |
