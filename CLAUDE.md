# Project: AI Fashion Stylist and Outfit Visualizer

Mission: collapse hours of Pinterest/Instagram outfit scrolling into seconds. Judge every feature by whether it gets the user to a confident "wear this" decision faster.

## Security rules (non-negotiable)

1. No secrets in frontend code. Never use `VITE_` for keys. All third-party and LLM calls happen in `api/` only.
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
