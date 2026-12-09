# Project: AI Fashion Stylist and Outfit Visualizer

Mission: collapse hours of Pinterest/Instagram outfit scrolling into seconds. Judge every feature by whether it gets the user to a confident "wear this" decision faster.

## Security rules (non-negotiable)

1. No secrets in frontend code. Never use `VITE_` for secret keys (the public Supabase URL and anon key are the only allowed `VITE_` values, because the data tables have no public access). All third-party and LLM calls happen in `api/` only.
2. No data access without rules. Every closet, lookbook, and upload read or write is scoped to the authenticated user. No public storage buckets.
3. No unlimited uploads. Enforce size cap, MIME allowlist, and magic-byte check server-side via `api/_lib/security.ts`.
4. No unchecked paid features. Gating, quotas, and plan checks are enforced on the server, never trusted from the client.
5. No uncapped AI or agent endpoints. Every AI route calls the per-user and global limiter, validates input length, and caps output tokens.
6. Link scraping only through `safeFetchUrl` (https only, blocks private IPs, size and time limits, no arbitrary redirects).
7. `.env` stays gitignored. gitleaks must pass before merge. Update `SECURITY_REVIEW.md` when an endpoint is added.

## Conventions

- React + TypeScript (Vite). Serverless functions in `api/` (Vercel style).
- Styling engine and closet matching are deterministic, rule based, and live in `src/engine/`. The LLM only narrates the "why"; it never decides the pairing.
- Cheap operations (rules, colorway swap, closet matching) stay free and instant. Only image generation is metered.
- UI build order: Realtime Colors (palette, fonts), then Haikei (SVG backgrounds), then Motion Primitives (animation).
- Do not use em dashes in any copy or docs.
- Changes ship as pull requests for review, not direct commits to the default branch.

## Design rules: no AI slop (non-negotiable)

Check every screen and every line of copy against this list before committing. `npm run check` runs `scripts/check-design.mjs` for the parts a machine can catch.

1. No arrows on buttons or links.
2. No dots or bullets between words (no "A · B · C" strips).
3. No eyebrow labels above headings. At most one on the whole site, and only when it carries information.
4. No cream or beige page backgrounds. Backgrounds are cool grey or white.
5. No single italic word inside a headline.
6. No sparkle icons.
7. Not everything in a card. Use plain layout, spacing and rules first.
8. Never the word "quiet".
9. No numbered sections or numbered step labels.
10. No pulsing green status dots.
11. No blurry glows or blobs behind the hero.
12. No Instrument Serif.
13. No colored left borders on blocks.
14. No row of three icon cards.
15. No pill badge above the headline.
16. Never the word "real" as a selling point.
17. No made-up stats, testimonials, user counts or logos.
18. No two-word sentence headlines ("Stop scrolling. Start wearing.").
19. No sections that fade or slide in on scroll.
20. No dithering or noise textures.

Also avoid: gradient text, glassmorphism everywhere, rounded-2xl on everything, centered hero with two buttons, emoji as icons.

### Exception for this app only (2026-12-09)

By the owner's decision, this app may use the following despite rules 3, 7, 9, 14, 18, 19: a stats row (values must be computed from the engine, never invented), eyebrow labels in mono type, a peach and amber hero gradient, scroll-triggered text and section reveals (GSAP, Lenis), and cards or tiles. Rules 17 (no made-up stats, testimonials, logos), 8, 12, 16, the em dash ban and the security rules still apply. This exception does not carry to other projects.
