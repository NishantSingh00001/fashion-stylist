import { createRemoteJWKSet, jwtVerify } from "jose";
import { HttpError } from "./http.ts";

/**
 * Verifies a Firebase ID token on the server. The client is never trusted to say who it is:
 * the user id comes only from a token signed by Google for this Firebase project.
 */
const JWKS = createRemoteJWKSet(
  new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"),
);

export async function requireUser(req: Request): Promise<{ uid: string }> {
  const projectId = process.env.FIREBASE_PROJECT_ID;
  if (!projectId) throw new HttpError(503, "auth is not configured");
  const match = /^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/.exec(req.headers.get("authorization") ?? "");
  if (!match || match[1].length > 4096) throw new HttpError(401, "sign in required");
  try {
    const { payload } = await jwtVerify(match[1], JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
      algorithms: ["RS256"],
    });
    if (typeof payload.sub !== "string" || payload.sub.length === 0 || payload.sub.length > 128) {
      throw new Error("bad subject");
    }
    return { uid: payload.sub };
  } catch {
    throw new HttpError(401, "invalid or expired session");
  }
}
