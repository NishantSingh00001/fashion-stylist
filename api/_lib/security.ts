import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

/** Server-side guards. Import these from every route in api/. Never ship to the browser. */

// ---------- Upload validation ----------

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type AllowedImageType = (typeof ALLOWED_IMAGE_TYPES)[number];

export const MAX_UPLOAD_BYTES = Number(process.env.MAX_UPLOAD_BYTES ?? 5 * 1024 * 1024);

function sniffImageType(buf: Uint8Array): AllowedImageType | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) return "image/png";
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) return "image/webp";
  return null;
}

export type UploadCheck = { ok: true; type: AllowedImageType } | { ok: false; reason: string };

/** Size cap, MIME allowlist, and magic-byte check. The declared type is never trusted alone. */
export function validateImageUpload(buf: Uint8Array, declaredType: string): UploadCheck {
  if (buf.length === 0) return { ok: false, reason: "empty file" };
  if (buf.length > MAX_UPLOAD_BYTES) return { ok: false, reason: "file too large" };
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(declaredType)) {
    return { ok: false, reason: "unsupported type" };
  }
  const sniffed = sniffImageType(buf);
  if (!sniffed || sniffed !== declaredType) return { ok: false, reason: "content does not match type" };
  return { ok: true, type: sniffed };
}

// ---------- SSRF-safe URL fetch (for pasted product or inspiration links) ----------

function isPrivateIp(ip: string): boolean {
  const v = isIP(ip);
  if (v === 4) {
    const [a, b] = ip.split(".").map(Number);
    return (
      a === 10 || a === 127 || a === 0 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127)
    );
  }
  if (v === 6) {
    const l = ip.toLowerCase();
    return l === "::1" || l === "::" || l.startsWith("fc") || l.startsWith("fd") || l.startsWith("fe80") || l.startsWith("::ffff:");
  }
  return true;
}

export interface SafeFetchOptions {
  maxBytes?: number;
  timeoutMs?: number;
  maxRedirects?: number;
}

/**
 * Fetches a user-supplied https URL with SSRF protection: https only, no credentials,
 * public IPs only (re-checked on every redirect hop), byte cap, and timeout.
 * Note: DNS is resolved before fetch; for strict protection against DNS rebinding,
 * pin the resolved IP at the HTTP agent level in production.
 */
export async function safeFetchUrl(rawUrl: string, opts: SafeFetchOptions = {}): Promise<{ body: Uint8Array; contentType: string }> {
  const maxBytes = opts.maxBytes ?? 3 * 1024 * 1024;
  const timeoutMs = opts.timeoutMs ?? 8000;
  const maxRedirects = opts.maxRedirects ?? 3;

  let url = new URL(rawUrl);
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (url.protocol !== "https:") throw new Error("https only");
    if (url.username || url.password) throw new Error("credentials in url not allowed");
    if (url.port && url.port !== "443") throw new Error("port not allowed");

    const addrs = await lookup(url.hostname, { all: true });
    if (addrs.length === 0 || addrs.some((a) => isPrivateIp(a.address))) throw new Error("host not allowed");

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    try {
      const res = await fetch(url, { redirect: "manual", signal: ctrl.signal });
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get("location");
        if (!loc) throw new Error("bad redirect");
        url = new URL(loc, url);
        continue;
      }
      if (!res.ok || !res.body) throw new Error("fetch failed");

      const chunks: Uint8Array[] = [];
      let total = 0;
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) {
        total += chunk.length;
        if (total > maxBytes) throw new Error("response too large");
        chunks.push(chunk);
      }
      const body = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { body.set(c, off); off += c.length; }
      return { body, contentType: res.headers.get("content-type") ?? "" };
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error("too many redirects");
}

// ---------- Rate limiting for AI and expensive endpoints ----------

const hits = new Map<string, { count: number; resetAt: number }>();

/**
 * In-memory fixed-window limiter. Fine for local dev and a single warm instance only.
 * Serverless instances do not share memory, so swap the store for Redis or KV before launch
 * (tracked in SECURITY_REVIEW.md).
 */
export function rateLimit(key: string, limit: number, windowMs: number): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = hits.get(key);
  if (!entry || entry.resetAt <= now) {
    hits.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, remaining: limit - 1 };
  }
  entry.count += 1;
  return { allowed: entry.count <= limit, remaining: Math.max(0, limit - entry.count) };
}

/** Hard cap on free-text sent to an LLM, so one request cannot burn the budget. */
export function clampText(input: unknown, maxChars: number): string {
  return typeof input === "string" ? input.slice(0, maxChars) : "";
}
