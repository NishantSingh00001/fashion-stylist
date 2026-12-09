/** Small helpers shared by every API route. */

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const BASE_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "x-content-type-options": "nosniff",
};

export function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: BASE_HEADERS });
}

/** Reads a JSON body with a hard size cap, so a client cannot stream a huge payload at us. */
export async function readJson(req: Request, maxBytes = 4096): Promise<unknown> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new HttpError(413, "payload too large");
  const text = await req.text();
  if (new TextEncoder().encode(text).length > maxBytes) throw new HttpError(413, "payload too large");
  try {
    return JSON.parse(text);
  } catch {
    throw new HttpError(400, "invalid json");
  }
}

/** Wraps a handler so thrown HttpErrors become clean responses and nothing internal leaks. */
export async function guard(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status);
    console.error("unhandled api error", e instanceof Error ? e.message : "unknown");
    return json({ error: "server error" }, 500);
  }
}
