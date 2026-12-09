# Security Review

Audit against the five vibe-code mistakes. Update this file whenever an endpoint or storage area is added.

Status key: DONE, PARTIAL (guard exists, not yet wired to a route), TODO.

## 1. Secrets in frontend code
- DONE: `.env` and `.env.*` are gitignored; `.env.example` lists names only.
- DONE: gitleaks GitHub Action runs on every pull request and push to main.
- RULE: no `VITE_` variables for keys. Third-party and LLM calls live in `api/` only.

## 2. Data access without rules
- TODO: per-user auth and storage rules for closet photos, lookbook, and feedback. Default deny. No public buckets; serve images through short-lived signed URLs.

## 3. Unlimited uploads
- PARTIAL: `validateImageUpload` enforces a 5 MB cap, a JPEG/PNG/WebP allowlist, and a magic-byte check. Wire into the closet upload route when it exists.
- PARTIAL: `safeFetchUrl` caps pasted-link fetches at 3 MB, 8 s, https only, public IPs only, 3 redirects, rechecked per hop.
- TODO: per-user closet item count cap and total storage quota.
- DONE: `validateGarment` (src/engine/closet.ts) rejects malformed garment data (unknown subtype, category mismatch, non-hex color, oversized strings) before it reaches the engine. Call it in every route that accepts closet items.

## 4. Paid features unchecked on the server
- TODO: plan and quota checks for image generation, enforced in the route handler, never from client flags.

## 5. Uncapped AI and agent endpoints
- PARTIAL: `rateLimit` and `clampText` exist. In-memory store only works on a single instance.
- TODO before launch: move the limiter to Redis or KV, add a global daily budget cap, set `max_tokens` on every model call, cache results per input signature.

## Other risks to track
- Link scraping of Pinterest or Instagram may violate their terms and break often. Prefer the mobile share-target (user shares the image directly) over scraping pages.
- Closet photos are personal data. Add a delete-my-data path and avoid logging image contents.
- DNS rebinding: pin the resolved IP in the HTTP agent for `safeFetchUrl` before launch.
- Add security headers (CSP, `X-Content-Type-Options`, `Referrer-Policy`) in the host config.

## Frontend hardening (UI foundation PR)

- `vercel.json` sets CSP (self only, inline styles allowed for animation libraries), nosniff, frame deny, referrer policy, permissions policy and HSTS.
- No keys or secrets in `src/`. No network calls from the UI yet. Third-party fonts are self-hosted via fontsource.
- Animation libraries (GSAP, Lenis, motion) run client side only and make no requests.

## Endpoint: `/api/closet` (GET, POST, PATCH, DELETE)

- Auth: Supabase session token verified server side through Supabase's auth server (`api/_lib/auth.ts`). User id comes only from that answer.
- Data access: every query filters by the verified user id; table has RLS enabled with no policies and no grants for anon and authenticated roles.
- Input: `buildGarment` keeps known fields only, derives category from subtype, clamps text, validates with the engine's `validateGarment`. Body capped at 4 KB.
- Quotas on the server: 200 pieces per user, per-user read and write rate limits (in-memory for now, move to KV or Redis before launch).
- No uploads, no outbound fetches, no AI calls in this route.
- Frontend: the Supabase URL and anon key use `VITE_` names because they are public by design (documented exception to rule 1): the table has RLS on with no policies and no grants, so the anon key reads and writes nothing. The service role key is server only.

## Endpoint: `/api/closet-photo` (POST)

- Auth: Supabase session verified server side; the piece must belong to the caller (`id` and `user_id` both matched).
- Upload rule 3: body read with a hard byte cap (`MAX_UPLOAD_BYTES`, 5 MB), MIME allowlist (JPEG, PNG, WebP), magic-byte check that must match the declared type (`validateImageUpload`).
- Storage: private bucket `closet-photos` (no policies, so only the service role can touch it), path `user_id/item_id.ext`, old file removed on replace and on delete. The browser only ever gets 1 hour signed links.
- Privacy: the client re-encodes photos to JPEG before upload, which drops EXIF location and camera data.
- Quota: 20 uploads per user per hour.

## Endpoint: `/api/closet-link` (POST)

- Rule 6: fetches only through `safeFetchUrl` (https only, public IPs only, re-checked per redirect, 3 redirects max, 1.5 MB cap, 6 s timeout). Non-HTML responses are rejected.
- Output is text only (name, brand, type, colour). Product images are not fetched, stored or returned. The link is kept as `source_url` (https only, 500 chars max, checked in code and by a database constraint) and shown with `rel="noopener noreferrer nofollow"`.
- Limits: 40 per hour signed in, 10 per hour per IP signed out, 300 per minute globally. Body capped at 1 KB.
- Parsing is regex and JSON only, no HTML execution; JSON-LD walk is bounded (20 blocks, 200 nodes).

## Device mode (signed out)

Closet items in localStorage are treated as untrusted on load: each must pass `validateGarment`, photos must be small base64 JPEG data URLs, and product links must be https.
