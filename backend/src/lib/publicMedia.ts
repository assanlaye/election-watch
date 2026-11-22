import { existsSync, readFileSync } from "fs";
import path from "path";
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

function contentTypeForFile(filePath: string, fallback: string) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  if (ext === ".webp") return "image/webp";
  if (ext === ".gif") return "image/gif";
  if (ext === ".pdf") return "application/pdf";
  return fallback;
}

/** Serve a file from `public/` when `dataUrl` is a root-relative public path. */
function publicFileResponse(
  req: NextRequest,
  publicPath: string,
  fallbackType: string,
) {
  if (
    !publicPath.startsWith("/") ||
    publicPath.startsWith("//") ||
    publicPath.includes("..")
  ) {
    return null;
  }
  const relative = publicPath.replace(/^\//, "").split("?")[0];
  const filePath = path.join(process.cwd(), "public", relative);
  if (!existsSync(filePath)) return null;
  const body = readFileSync(filePath);
  return withCors(
    req,
    new Response(new Uint8Array(body), {
      status: 200,
      headers: {
        "Content-Type": contentTypeForFile(filePath, fallbackType),
        "Cache-Control": "public, max-age=86400, stale-while-revalidate=604800",
      },
    }),
  );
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
    // Prefer reading from public/ so we never hit immutable redirect headers.
    const fromDisk = publicFileResponse(req, dataUrl, fallbackType);
    if (fromDisk) return fromDisk;

    // External / absolute URL — redirect with CORS-safe rebuild.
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
