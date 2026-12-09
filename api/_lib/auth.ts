import { db } from "./db.ts";
import { HttpError } from "./http.ts";

/**
 * Verifies the caller's Supabase session token on the server. The client is never trusted to
 * say who it is: the user id comes only from the auth server's answer about this token.
 */
export async function requireUser(req: Request): Promise<{ uid: string }> {
  const match = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.get("authorization") ?? "");
  if (!match || match[1].length > 4096) throw new HttpError(401, "sign in required");
  const { data, error } = await db().auth.getUser(match[1]);
  const uid = data.user?.id;
  if (error || !uid || uid.length > 128) throw new HttpError(401, "invalid or expired session");
  return { uid };
}
