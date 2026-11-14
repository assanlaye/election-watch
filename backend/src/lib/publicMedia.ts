import { NextRequest } from "next/server";

import { withCors } from "@/lib/cors";

/** Decode a data: URL into bytes + content type for public media responses. */
export function parseDataUrl(
  dataUrl: string,
): { contentType: string; body: Buffer } | null {
  const match = dataUrl.match(/^data:([^;,]+)?(?:;charset=[^;,]+)?;base64,(.+)$/i);
  if (!match?.[2]) return null;
  try {
    return {
      contentType: match[1] || "application/octet-stream",
      body: Buffer.from(match[2], "base64"),
    };
  } catch {
    return null;
  }
}

export function mediaResponse(
  req: NextRequest,
  dataUrl: string | null | undefined,
  fallbackType: string,
) {
  if (!dataUrl?.trim()) {
    return withCors(req, Response.json({ error: "Not found" }, { status: 404 }));
  }
  if (!dataUrl.startsWith("data:")) {
    // Stored as a path/URL — redirect so the client can fetch it.
    return withCors(
      req,
      Response.redirect(new URL(dataUrl, req.url), 302),
    );
  }
  const parsed = parseDataUrl(dataUrl);
  if (!parsed) {
    return withCors(req, Response.json({ error: "Invalid media" }, { status: 500 }));
  }
  return withCors(
    req,
    new Response(new Uint8Array(parsed.body), {
      status: 200,
      headers: {
        "Content-Type": parsed.contentType || fallbackType,
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    }),
  );
}
