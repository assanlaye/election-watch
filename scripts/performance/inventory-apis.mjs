#!/usr/bin/env node
/**
 * Phase 1 — static API inventory (no network, no DB).
 * Output: docs/performance-audit/results/api-inventory.json
 */
import fs from "node:fs";
import path from "node:path";

const root = path.resolve("backend/src/app/api");
const outDir = path.resolve("docs/performance-audit/results");

function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (e.name === "route.ts") acc.push(p);
  }
  return acc;
}

const routes = walk(root).map((file) => {
  const text = fs.readFileSync(file, "utf8");
  const methods = [
    ...new Set(
      [...text.matchAll(/export async function (GET|POST|PUT|PATCH|DELETE)/g)].map(
        (m) => m[1],
      ),
    ),
  ];
  const rel = path.relative(root, file).replace(/\\/g, "/").replace(/\/route\.ts$/, "");
  return {
    path: `/api/${rel}`,
    methods,
    file: path.relative(process.cwd(), file).replace(/\\/g, "/"),
    usesPrisma: /\bprisma\b|withDb\(/.test(text),
    usesCache: /cacheGetOrSet|cacheGet|cacheDel|cacheSet/.test(text),
    usesClerk: /requireClerkVoter|@clerk/.test(text),
    usesAdminAuth: /requireAdminContext|requireAuth/.test(text),
    usesRateLimit: /rateLimit\(/.test(text),
  };
});

fs.mkdirSync(outDir, { recursive: true });
const payload = {
  generatedAt: new Date().toISOString(),
  gitCommit: process.env.GIT_COMMIT || "unknown",
  count: routes.length,
  routes,
};
fs.writeFileSync(
  path.join(outDir, "api-inventory.json"),
  JSON.stringify(payload, null, 2),
);
console.log(`Wrote ${routes.length} routes → docs/performance-audit/results/api-inventory.json`);
