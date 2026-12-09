import { requireUser } from "./_lib/auth.ts";
import { clientIp } from "./_lib/body.ts";
import { guard, HttpError, json, readJson } from "./_lib/http.ts";
import { parseProductHtml } from "./_lib/product.ts";
import { rateLimit, safeFetchUrl } from "./_lib/security.ts";

/**
 * Reads name, brand, type and colour from a pasted product link so the user does not type them.
 * Only text comes back; the product image is not copied. Fetching goes through safeFetchUrl.
 */
export function POST(req: Request) {
  return guard(async () => {
    if (!rateLimit("link:global", 300, 60_000).allowed) throw new HttpError(429, "busy, try again shortly");
    const who = req.headers.get("authorization") ? `u:${(await requireUser(req)).uid}` : `ip:${clientIp(req)}`;
    const perHour = who.startsWith("u:") ? 40 : 10;
    if (!rateLimit(`link:${who}`, perHour, 60 * 60_000).allowed) throw new HttpError(429, "too many links, try again later");

    const body = (await readJson(req, 1024)) as { url?: unknown };
    if (typeof body.url !== "string" || body.url.length > 500) throw new HttpError(400, "invalid link");
    let url: URL;
    try { url = new URL(body.url.trim()); } catch { throw new HttpError(400, "invalid link"); }
    if (url.protocol !== "https:") throw new HttpError(400, "only https links are supported");

    let html: string;
    try {
      const res = await safeFetchUrl(url.href, { maxBytes: 1_500_000, timeoutMs: 6000, maxRedirects: 3 });
      if (!/text\/html|application\/xhtml/i.test(res.contentType)) throw new Error("not a page");
      html = new TextDecoder("utf-8", { fatal: false }).decode(res.body);
    } catch {
      throw new HttpError(422, "could not read that page");
    }
    const guess = parseProductHtml(html);
    if (!guess.name && !guess.subtype) throw new HttpError(422, "no product details found on that page");
    return json({ ...guess, sourceUrl: url.href });
  });
}
