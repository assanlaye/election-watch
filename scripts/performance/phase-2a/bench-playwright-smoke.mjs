#!/usr/bin/env node
/**
 * Minimal Playwright cold/warm load for production server pages.
 * Does not bypass auth — login page + unauthenticated admin redirect only.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(
  path.resolve("backend/node_modules/playwright"),
);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const resultsDir = path.resolve(
  __dirname,
  "../../../docs/performance-audit/phase-2a/results",
);
const base = (process.env.BASE_URL || "http://127.0.0.1:4010").replace(/\/$/, "");
if (process.env.ALLOW_PERF_HTTP !== "1") {
  console.error("Set ALLOW_PERF_HTTP=1");
  process.exit(2);
}

async function measure(page, url) {
  const client = await page.context().newCDPSession(page);
  await client.send("Performance.enable");
  const t0 = Date.now();
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 });
  // Wait for meaningful content (not networkidle — polling apps)
  await page.waitForSelector("body", { timeout: 30000 });
  const nav = await page.evaluate(() => {
    const t = performance.getEntriesByType("navigation")[0];
    const paints = performance.getEntriesByType("paint");
    const fcp = paints.find((p) => p.name === "first-contentful-paint");
    return {
      ttfb: t ? t.responseStart - t.requestStart : null,
      domContentLoaded: t ? t.domContentLoadedEventEnd - t.startTime : null,
      load: t ? t.loadEventEnd - t.startTime : null,
      fcp: fcp ? fcp.startTime : null,
      transferSize: t ? t.transferSize : null,
    };
  });
  return { wallMs: Date.now() - t0, ...nav };
}

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();

const urls = [`${base}/login`, `${base}/admin`];
const out = {
  kind: "PLAYWRIGHT_SMOKE",
  generatedAt: new Date().toISOString(),
  baseUrl: base,
  iterations: 10,
  note: "Warm-up excluded (1). Auth-gated admin measured as redirect/login wall only.",
  pages: {},
};

for (const url of urls) {
  await measure(page, url); // warm-up
  const rows = [];
  for (let i = 0; i < 10; i++) {
    rows.push(await measure(page, url));
  }
  const key = url.replace(base, "") || "/";
  out.pages[key] = {
    samples: rows,
    medianWallMs: [...rows.map((r) => r.wallMs)].sort((a, b) => a - b)[
      Math.floor(rows.length / 2)
    ],
    medianFcpMs: [...rows.map((r) => r.fcp || 0)].sort((a, b) => a - b)[
      Math.floor(rows.length / 2)
    ],
  };
}

await browser.close();
fs.mkdirSync(resultsDir, { recursive: true });
fs.writeFileSync(
  path.join(resultsDir, "playwright-smoke.json"),
  JSON.stringify(out, null, 2),
);
console.log(JSON.stringify(out, null, 2));
