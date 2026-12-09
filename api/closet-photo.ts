import { requireUser } from "./_lib/auth.ts";
import { readBytes } from "./_lib/body.ts";
import { db } from "./_lib/db.ts";
import { guard, HttpError, json } from "./_lib/http.ts";
import { MAX_UPLOAD_BYTES, rateLimit, validateImageUpload } from "./_lib/security.ts";

export const PHOTO_BUCKET = "closet-photos";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" } as const;

/**
 * Attaches a photo to one of the caller's closet pieces. Body is the raw image.
 * Checks: signed in, owns the piece, size cap, MIME allowlist, magic bytes. Private bucket only.
 */
export function POST(req: Request) {
  return guard(async () => {
    const { uid } = await requireUser(req);
    if (!rateLimit(`photo:${uid}`, 20, 60 * 60_000).allowed) throw new HttpError(429, "too many uploads, try again later");
    const id = new URL(req.url).searchParams.get("id") ?? "";
    if (!UUID.test(id)) throw new HttpError(400, "invalid id");

    const bytes = await readBytes(req, MAX_UPLOAD_BYTES);
    const check = validateImageUpload(bytes, (req.headers.get("content-type") ?? "").split(";")[0].trim());
    if (!check.ok) throw new HttpError(415, check.reason);

    const owned = await db().from("closet_items").select("id,photo_path").eq("id", id).eq("user_id", uid).maybeSingle();
    if (owned.error) throw new Error("db read failed");
    if (!owned.data) throw new HttpError(404, "not found");

    const path = `${uid}/${id}.${EXT[check.type]}`;
    const old = (owned.data as { photo_path: string | null }).photo_path;
    const up = await db().storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType: check.type, upsert: true });
    if (up.error) throw new Error("storage upload failed");
    if (old && old !== path) await db().storage.from(PHOTO_BUCKET).remove([old]);

    const upd = await db().from("closet_items").update({ photo_path: path }).eq("id", id).eq("user_id", uid);
    if (upd.error) throw new Error("db update failed");
    const signed = await db().storage.from(PHOTO_BUCKET).createSignedUrl(path, 3600);
    return json({ imageUrl: signed.data?.signedUrl ?? null }, 201);
  });
}
