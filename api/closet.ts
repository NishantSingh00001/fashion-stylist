import { SUBTYPES, validateGarment } from "../src/engine/index.ts";
import type { Garment, Subtype } from "../src/engine/index.ts";
import { requireUser } from "./_lib/auth.ts";
import { db } from "./_lib/db.ts";
import { guard, HttpError, json, readJson } from "./_lib/http.ts";
import { clampText, rateLimit } from "./_lib/security.ts";
import { PHOTO_BUCKET } from "./closet-photo.ts";

/** Per-user caps, enforced here and never trusted from the client. */
export const MAX_CLOSET_ITEMS = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS = "id,name,category,subtype,color,fit,pattern,availability,photo_path,source_url";
const AVAILABILITY = new Set(["available", "laundry", "tailoring", "lost"]);

interface Row {
  id: string; name: string; category: Garment["category"]; subtype: Subtype; color: string;
  fit: Garment["fit"]; pattern: Garment["pattern"]; availability: NonNullable<Garment["availability"]>;
  photo_path: string | null; source_url: string | null;
}

function toGarment({ photo_path: _p, source_url, ...r }: Row, imageUrl?: string | null): Garment {
  return { ...r, owned: true, ...(imageUrl ? { imageUrl } : {}), ...(source_url ? { sourceUrl: source_url } : {}) };
}

/** Short-lived signed links for private photos, fetched in one batch. */
async function withPhotos(rows: Row[]): Promise<Garment[]> {
  const paths = rows.map((r) => r.photo_path).filter((p): p is string => Boolean(p));
  const urls = new Map<string, string>();
  if (paths.length) {
    const { data } = await db().storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
    for (const d of data ?? []) if (d.path && d.signedUrl) urls.set(d.path, d.signedUrl);
  }
  return rows.map((r) => toGarment(r, r.photo_path ? urls.get(r.photo_path) : null));
}

/** Keeps a product link only if it is a plain https URL of sane length. */
export function cleanSourceUrl(v: unknown): string | null {
  if (typeof v !== "string" || v.length > 500) return null;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password ? u.href : null;
  } catch { return null; }
}

function limit(uid: string, kind: "read" | "write") {
  const [max, windowMs] = kind === "read" ? [120, 60_000] : [30, 60_000];
  if (!rateLimit(`closet:${kind}:${uid}`, max, windowMs).allowed) throw new HttpError(429, "slow down");
}

/** Builds a garment from untrusted input, keeping only known fields and deriving the category. */
export function buildGarment(input: unknown): Garment {
  const b = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const subtype = typeof b.subtype === "string" ? (b.subtype as Subtype) : undefined;
  const info = subtype ? SUBTYPES[subtype] : undefined;
  const g: Garment = {
    id: crypto.randomUUID(),
    name: clampText(b.name, 80).trim(),
    category: info?.category ?? ("top" as const),
    subtype: subtype as Subtype,
    color: typeof b.color === "string" ? b.color.toLowerCase() : "",
    fit: (typeof b.fit === "string" ? b.fit : "regular") as Garment["fit"],
    pattern: (typeof b.pattern === "string" ? b.pattern : "solid") as Garment["pattern"],
    owned: true,
  };
  const errors = validateGarment(g);
  if (errors.length) throw new HttpError(400, `invalid piece: ${errors.join(", ")}`);
  return g;
}

export function GET(req: Request) {
  return guard(async () => {
    const { uid } = await requireUser(req);
    limit(uid, "read");
    const { data, error } = await db().from("closet_items").select(COLUMNS).eq("user_id", uid)
      .order("created_at", { ascending: false }).limit(MAX_CLOSET_ITEMS);
    if (error) throw new Error("db read failed");
    return json({ items: await withPhotos(data as Row[]) });
  });
}

export function POST(req: Request) {
  return guard(async () => {
    const { uid } = await requireUser(req);
    limit(uid, "write");
    const body = await readJson(req);
    const g = buildGarment(body);
    const sourceUrl = cleanSourceUrl((body as { sourceUrl?: unknown } | null)?.sourceUrl);
    const { count, error: cErr } = await db().from("closet_items").select("id", { count: "exact", head: true }).eq("user_id", uid);
    if (cErr) throw new Error("db count failed");
    if ((count ?? 0) >= MAX_CLOSET_ITEMS) throw new HttpError(403, "closet is full");
    const { data, error } = await db().from("closet_items").insert({
      id: g.id, user_id: uid, name: g.name, category: g.category, subtype: g.subtype, color: g.color, fit: g.fit, pattern: g.pattern, source_url: sourceUrl,
    }).select(COLUMNS).single();
    if (error) throw new Error("db insert failed");
    return json({ item: toGarment(data as Row) }, 201);
  });
}

export function PATCH(req: Request) {
  return guard(async () => {
    const { uid } = await requireUser(req);
    limit(uid, "write");
    const b = (await readJson(req)) as { id?: unknown; availability?: unknown };
    if (typeof b.id !== "string" || !UUID.test(b.id)) throw new HttpError(400, "invalid id");
    if (typeof b.availability !== "string" || !AVAILABILITY.has(b.availability)) throw new HttpError(400, "invalid availability");
    const { data, error } = await db().from("closet_items").update({ availability: b.availability })
      .eq("id", b.id).eq("user_id", uid).select(COLUMNS).maybeSingle();
    if (error) throw new Error("db update failed");
    if (!data) throw new HttpError(404, "not found");
    const [item] = await withPhotos([data as Row]);
    return json({ item });
  });
}

export function DELETE(req: Request) {
  return guard(async () => {
    const { uid } = await requireUser(req);
    limit(uid, "write");
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!UUID.test(id)) throw new HttpError(400, "invalid id");
    const { data, error } = await db().from("closet_items").delete().eq("id", id).eq("user_id", uid).select("photo_path").maybeSingle();
    if (error) throw new Error("db delete failed");
    const path = (data as { photo_path: string | null } | null)?.photo_path;
    if (path) await db().storage.from(PHOTO_BUCKET).remove([path]);
    return json({ ok: true });
  });
}
