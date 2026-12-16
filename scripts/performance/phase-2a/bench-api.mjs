#!/usr/bin/env node
/**
 * Phase 2A API latency baseline against localhost production server + isolated DB.
 *
 * Usage:
 *   ALLOW_PERF_HTTP=1 BASE_URL=http://127.0.0.1:4000 \
 *   PERF_ADMIN_USER=perf_chairman PERF_ADMIN_PASS=perf-admin-local-only \
 *   node scripts/performance/phase-2a/bench-api.mjs
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const resultsDir = path.resolve(
  __dirname,
  "../../../docs/performance-audit/phase-2a/results",
);

const allow = process.env.ALLOW_PERF_HTTP === "1";
const base = (process.env.BASE_URL || "http://127.0.0.1:4000").replace(/\/$/, "");
if (!allow) {
  console.error("Set ALLOW_PERF_HTTP=1");
  process.exit(2);
}
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(base)) {
  console.error("BASE_URL must be localhost");
  process.exit(2);
}

function stats(values) {
  const a = [...values].sort((x, y) => x - y);
  const pct = (p) => a[Math.min(a.length - 1, Math.floor((p / 100) * a.length))];
  const mean = a.reduce((s, v) => s + v, 0) / (a.length || 1);
  return {
    n: a.length,
    min: a[0],
    max: a[a.length - 1],
    mean: Number(mean.toFixed(2)),
    median: Number(pct(50).toFixed(2)),
    p95: Number(pct(95).toFixed(2)),
    p99: Number(pct(99).toFixed(2)),
  };
}

async function timed(fn) {
  const t0 = performance.now();
  const result = await fn();
  return { ms: performance.now() - t0, ...result };
}

async function login() {
  const user = process.env.PERF_ADMIN_USER || "perf_chairman";
  const pass = process.env.PERF_ADMIN_PASS || "perf-admin-local-only";
  const res = await fetch(`${base}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username: user, password: pass }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`login failed ${res.status} ${JSON.stringify(json)}`);
  return json.token || json.accessToken || json.jwt;
}

async function runMany(label, n, fn) {
  const warm = Math.min(5, Math.floor(n / 10));
  for (let i = 0; i < warm; i++) await fn();
  const rows = [];
  for (let i = 0; i < n; i++) rows.push(await fn());
  const ok = rows.filter((r) => r.ok);
  return {
    label,
    samples: n,
    warmupExcluded: warm,
    ok: ok.length,
    errorRate: Number(((n - ok.length) / n).toFixed(4)),
    latencyMs: stats(ok.map((r) => r.ms)),
    payloadBytes: stats(ok.map((r) => r.bytes || 0)),
    statuses: rows.reduce((acc, r) => {
      acc[r.status] = (acc[r.status] || 0) + 1;
      return acc;
    }, {}),
  };
}

const token = await login();
const auth = { Authorization: `Bearer ${token}` };

// Discover a PERF election id
const electionsRes = await fetch(`${base}/api/admin/elections`, { headers: auth });
const electionsJson = await electionsRes.json();
const elections = electionsJson.elections || electionsJson || [];
const perf =
  (Array.isArray(elections) ? elections : []).find((e) =>
    String(e.title || "").startsWith("PERF-"),
  ) || (Array.isArray(elections) ? elections[0] : null);
const electionId = perf?.id;

const results = [];

results.push(
  await runMany("GET /api/public/elections", 50, async () => {
    const r = await timed(async () => {
      const res = await fetch(`${base}/api/public/elections`);
      const buf = Buffer.from(await res.arrayBuffer());
      return { status: res.status, bytes: buf.byteLength, ok: res.ok };
    });
    return r;
  }),
);

results.push(
  await runMany("GET /api/public/app-data", 100, async () => {
    const q = electionId
      ? `?electionId=${encodeURIComponent(electionId)}`
      : "";
    const r = await timed(async () => {
      const res = await fetch(`${base}/api/public/app-data${q}`);
      const buf = Buffer.from(await res.arrayBuffer());
      return { status: res.status, bytes: buf.byteLength, ok: res.ok };
    });
    return r;
  }),
);

results.push(
  await runMany("GET /api/public/app-data?fresh=1", 100, async () => {
    const q = electionId
      ? `?electionId=${encodeURIComponent(electionId)}&fresh=1`
      : "?fresh=1";
    const r = await timed(async () => {
      const res = await fetch(`${base}/api/public/app-data${q}`);
      const buf = Buffer.from(await res.arrayBuffer());
      return { status: res.status, bytes: buf.byteLength, ok: res.ok };
    });
    return r;
  }),
);

if (electionId) {
  results.push(
    await runMany("GET /api/admin/dashboard", 50, async () => {
      const r = await timed(async () => {
        const res = await fetch(
          `${base}/api/admin/dashboard?electionId=${electionId}`,
          { headers: auth },
        );
        const buf = Buffer.from(await res.arrayBuffer());
        return { status: res.status, bytes: buf.byteLength, ok: res.ok };
      });
      return r;
    }),
  );
  results.push(
    await runMany("GET /api/admin/results/live", 50, async () => {
      const r = await timed(async () => {
        const res = await fetch(
          `${base}/api/admin/results/live?electionId=${electionId}`,
          { headers: auth },
        );
        const buf = Buffer.from(await res.arrayBuffer());
        return { status: res.status, bytes: buf.byteLength, ok: res.ok };
      });
      return r;
    }),
  );
}

const out = {
  kind: "EMPIRICAL_API_BASELINE",
  generatedAt: new Date().toISOString(),
  baseUrl: base,
  electionId: electionId || null,
  results,
};
fs.mkdirSync(resultsDir, { recursive: true });
fs.writeFileSync(
  path.join(resultsDir, "api-baseline.json"),
  JSON.stringify(out, null, 2),
);
console.log(JSON.stringify(out, null, 2));
