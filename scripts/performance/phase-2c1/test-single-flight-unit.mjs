#!/usr/bin/env node
/**
 * Deterministic unit tests for single-flight + generation invalidation.
 * Mirrors backend/src/lib/ttlCache.ts algorithm (no Next/@ path needed).
 */
import { writeJson } from "./lib/common.mjs";

function createCache() {
  const store = new Map();
  const generationByKey = new Map();
  const inflightByKey = new Map();
  let loaderCalls = 0;

  const currentGeneration = (key) => generationByKey.get(key) ?? 0;
  const bumpGeneration = (key) =>
    generationByKey.set(key, currentGeneration(key) + 1);

  function cacheGet(key) {
    const hit = store.get(key);
    if (!hit) return undefined;
    if (Date.now() > hit.expiresAt) {
      store.delete(key);
      return undefined;
    }
    return hit.value;
  }

  function cacheSet(key, value, ttlMs) {
    store.set(key, { value, expiresAt: Date.now() + ttlMs });
  }

  function cacheDel(prefixOrKey) {
    if (store.has(prefixOrKey)) {
      store.delete(prefixOrKey);
      bumpGeneration(prefixOrKey);
    }
    for (const key of [...store.keys()]) {
      if (key.startsWith(prefixOrKey)) {
        store.delete(key);
        bumpGeneration(key);
      }
    }
    for (const key of [...inflightByKey.keys(), ...generationByKey.keys()]) {
      if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
        bumpGeneration(key);
      }
    }
    bumpGeneration(prefixOrKey);
  }

  async function cacheGetOrSet(key, ttlMs, loader) {
    const cached = cacheGet(key);
    if (cached !== undefined) return cached;
    const gen = currentGeneration(key);
    const existing = inflightByKey.get(key);
    if (existing && existing.generation === gen) return existing.promise;

    const startedGen = gen;
    let settle;
    let fail;
    const promise = new Promise((resolve, reject) => {
      settle = resolve;
      fail = reject;
    });
    inflightByKey.set(key, { promise, generation: startedGen });

    void (async () => {
      try {
        loaderCalls += 1;
        const value = await loader();
        if (currentGeneration(key) === startedGen) {
          cacheSet(key, value, ttlMs);
        }
        settle(value);
      } catch (e) {
        fail(e);
      } finally {
        const cur = inflightByKey.get(key);
        if (cur && cur.generation === startedGen && cur.promise === promise) {
          inflightByKey.delete(key);
        }
      }
    })();

    return promise;
  }

  return {
    cacheGetOrSet,
    cacheDel,
    cacheGet,
    get loaderCalls() {
      return loaderCalls;
    },
    get inflightSize() {
      return inflightByKey.size;
    },
  };
}

const checks = [];
function check(name, pass, detail) {
  checks.push({ name, pass: Boolean(pass), detail });
}

// A: 25 overlapping misses → 1 loader
{
  const c = createCache();
  let release;
  const gate = new Promise((r) => {
    release = r;
  });
  const loaders = Array.from({ length: 25 }, () =>
    c.cacheGetOrSet("k", 5000, async () => {
      await gate;
      return { n: 1 };
    }),
  );
  release();
  const values = await Promise.all(loaders);
  check("A_25_sync_one_loader", c.loaderCalls === 1, {
    loaderCalls: c.loaderCalls,
  });
  check(
    "A_25_same_result",
    values.every((v) => v.n === 1),
    {},
  );
}

// B: 100 overlapping → 1 loader
{
  const c = createCache();
  const loaders = Array.from({ length: 100 }, () =>
    c.cacheGetOrSet("k100", 5000, async () => {
      await new Promise((r) => setTimeout(r, 20));
      return 42;
    }),
  );
  const values = await Promise.all(loaders);
  check("B_100_one_loader", c.loaderCalls === 1 && values.every((v) => v === 42), {
    loaderCalls: c.loaderCalls,
  });
}

// C: different keys independent
{
  const c = createCache();
  await Promise.all([
    c.cacheGetOrSet("e1", 5000, async () => {
      await new Promise((r) => setTimeout(r, 30));
      return "a";
    }),
    c.cacheGetOrSet("e2", 5000, async () => {
      await new Promise((r) => setTimeout(r, 30));
      return "b";
    }),
  ]);
  check("C_independent_keys_two_loaders", c.loaderCalls === 2, {
    loaderCalls: c.loaderCalls,
  });
}

// J: stale in-flight cannot overwrite after cacheDel (vote invalidation)
{
  const c = createCache();
  let finishOld;
  const oldGate = new Promise((r) => {
    finishOld = r;
  });
  const oldP = c.cacheGetOrSet("tallies:e1", 5000, async () => {
    await oldGate;
    return { votes: 100, gen: "old" };
  });
  // Simulate successful vote invalidation while old computation runs.
  c.cacheDel("tallies:");
  const freshP = c.cacheGetOrSet("tallies:e1", 5000, async () => {
    return { votes: 101, gen: "new" };
  });
  const freshVal = await freshP;
  finishOld();
  const oldVal = await oldP;
  const cached = c.cacheGet("tallies:e1");
  check("J_old_inflight_does_not_win_cache", cached?.gen === "new", {
    cached,
    oldVal,
    freshVal,
  });
  check("J_old_still_resolves_for_waiters", oldVal.gen === "old", { oldVal });
  check("J_two_loaders_after_invalidate", c.loaderCalls === 2, {
    loaderCalls: c.loaderCalls,
  });
}

// K: failed computation cleans inflight; next can retry
{
  const c = createCache();
  let attempts = 0;
  await c
    .cacheGetOrSet("fail", 5000, async () => {
      attempts += 1;
      throw new Error("boom");
    })
    .catch(() => {});
  check("K_inflight_cleared_after_fail", c.inflightSize === 0, {
    inflight: c.inflightSize,
  });
  const ok = await c.cacheGetOrSet("fail", 5000, async () => {
    attempts += 1;
    return "ok";
  });
  check("K_retry_succeeds", ok === "ok" && attempts === 2, { attempts, ok });
}

// Warm hit does not re-run loader
{
  const c = createCache();
  await c.cacheGetOrSet("warm", 5000, async () => 1);
  await c.cacheGetOrSet("warm", 5000, async () => 2);
  check("warm_hit_single_loader", c.loaderCalls === 1, {
    loaderCalls: c.loaderCalls,
  });
}

const failed = checks.filter((c) => !c.pass).map((c) => c.name);
const out = {
  kind: "PHASE_2C1_UNIT_SINGLE_FLIGHT",
  generatedAt: new Date().toISOString(),
  checks,
  failed,
  passed: checks.length - failed.length,
  total: checks.length,
};
writeJson("unit-single-flight.json", out);
console.log(JSON.stringify({ passed: out.passed, total: out.total, failed }, null, 2));
process.exit(failed.length ? 1 : 0);
