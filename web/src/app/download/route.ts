import { NextResponse } from "next/server";

import { apkRelease } from "@/lib/apkRelease";
import { createApkSignedDownloadUrl, getR2Config } from "@/lib/r2";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function missingHtml(title: string, body: string) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} · Election Watch</title>
  <style>
    body { margin:0; font-family: system-ui, sans-serif; background:#f4f6f9; color:#0f1729; }
    main { max-width: 28rem; margin: 4rem auto; padding: 1.5rem; background:#fff; border-radius: 1rem; box-shadow: 0 8px 24px rgba(15,23,41,.08); }
    h1 { font-size: 1.25rem; margin: 0 0 .75rem; color:#162B5A; }
    p { margin: 0 0 1rem; line-height: 1.5; color:#6b7285; font-size: .95rem; }
    a { color:#162B5A; font-weight: 600; }
  </style>
</head>
<body>
  <main>
    <h1>${title}</h1>
    <p>${body}</p>
    <p><a href="/">← Back to Election Watch</a></p>
  </main>
</body>
</html>`;
}

/**
 * Permanent public download URL: /download
 * Always resolves to the latest APK stored in Cloudflare R2.
 */
export async function GET() {
  if (!getR2Config()) {
    return new NextResponse(
      missingHtml(
        "Download unavailable",
        "Android downloads are not configured on this deployment yet. Please try again later.",
      ),
      {
        status: 503,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      },
    );
  }

  try {
    const signed = await createApkSignedDownloadUrl(90);
    if (!signed) {
      return new NextResponse(
        missingHtml(
          "APK not found",
          `Version ${apkRelease.version} is not available in storage right now. Please check back soon.`,
        ),
        {
          status: 404,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        },
      );
    }

    // 302 to R2 — browser downloads the binary directly from Cloudflare.
    return NextResponse.redirect(signed.url, 302);
  } catch (err) {
    console.error("APK download failed", err);
    return new NextResponse(
      missingHtml(
        "Download failed",
        "Something went wrong while preparing your download. Please try again in a moment.",
      ),
      {
        status: 502,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      },
    );
  }
}
