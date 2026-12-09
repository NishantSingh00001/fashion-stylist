import { SUBTYPES, validateGarment } from "../src/engine/index.ts";
import type { Garment, Subtype } from "../src/engine/index.ts";
import { requireUser } from "./_lib/auth.ts";
import { db } from "./_lib/db.ts";
import { guard, HttpError, json, readJson } from "./_lib/http.ts";
import { clampText, rateLimit } from "./_lib/security.ts";

/** Per-user caps, enforced here and never trusted from the client. */
export const MAX_CLOSET_ITEMS = 200;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const COLUMNS = "id,name,category,subtype,color,fit,pattern,availability";
const AVAILABILITY = new Set(["available", "laundry", "tailoring", "lost"]);

interface Row {
  id: string; name: string; category: Garment["category"]; subtype: Subtype; color: string;
  fit: Garment["fit"]; pattern: Garment["pattern"]; availability: NonNullable<Garment["availability"]>;
}

const toGarment = (r: Row): Garment => ({ ...r, owned: true });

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
    return json({ items: (data as Row[]).map(toGarment) });
  });
}

export function POST(req: Request) {
  return guard(async () => {
    const { uid } = await requireUser(req);
    limit(uid, "write");
    const g = buildGarment(await readJson(req));
    const { count, error: cErr } = await db().from("closet_items").select("id", { count: "exact", head: true }).eq("user_id", uid);
    if (cErr) throw new Error("db count failed");
    if ((count ?? 0) >= MAX_CLOSET_ITEMS) throw new HttpError(403, "closet is full");
    const { data, error } = await db().from("closet_items").insert({
      id: g.id, user_id: uid, name: g.name, category: g.category, subtype: g.subtype, color: g.color, fit: g.fit, pattern: g.pattern,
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
    return json({ item: toGarment(data as Row) });
  });
}

export function DELETE(req: Request) {
  return guard(async () => {
    const { uid } = await requireUser(req);
    limit(uid, "write");
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!UUID.test(id)) throw new HttpError(400, "invalid id");
    const { error } = await db().from("closet_items").delete().eq("id", id).eq("user_id", uid);
    if (error) throw new Error("db delete failed");
    return json({ ok: true });
  });
}
