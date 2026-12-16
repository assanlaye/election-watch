/**
 * Tiny process-local TTL cache for hot admin/public reads.
 * Phase 2C.1: per-key single-flight + generation-aware invalidation
 * so concurrent misses share one loader and stale in-flight work cannot
 * repopulate the cache after cacheDel / a newer generation.
 */

import {
  perfCacheHit,
  perfCacheMiss,
  perfCoalesced,
  perfEnabled,
  perfInc,
  perfLoaderEnd,
  perfLoaderStart,
  perfSingleFlightStart,
} from "@/lib/perfInstrument";

type Entry<T> = { value: T; expiresAt: number };

type Inflight<T> = {
  promise: Promise<T>;
  generation: number;
};

const store = new Map<string, Entry<unknown>>();
/** Per-key generation; bumped by cacheDel so obsolete loaders cannot write. */
const generationByKey = new Map<string, number>();
/** In-flight loaders keyed by cache key (process-local only). */
const inflightByKey = new Map<string, Inflight<unknown>>();

function currentGeneration(key: string): number {
  return generationByKey.get(key) ?? 0;
}

function bumpGeneration(key: string): void {
  generationByKey.set(key, currentGeneration(key) + 1);
}

export function cacheGet<T>(key: string): T | undefined {
  const hit = store.get(key);
  if (!hit) return undefined;
  if (Date.now() > hit.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return hit.value as T;
}

export function cacheSet<T>(key: string, value: T, ttlMs: number): void {
  store.set(key, { value, expiresAt: Date.now() + Math.max(0, ttlMs) });
}

/**
 * Invalidate exact key or all keys with the given prefix.
 * Bumps generations so in-flight loaders that started earlier cannot
 * overwrite a newer cache (or a post-vote empty slot).
 */
export function cacheDel(prefixOrKey: string): void {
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
  // Bump generations for in-flight / known keys even if already deleted from store.
  for (const key of [...inflightByKey.keys(), ...generationByKey.keys()]) {
    if (key === prefixOrKey || key.startsWith(prefixOrKey)) {
      bumpGeneration(key);
    }
  }
  // Ensure the prefix itself advances so brand-new keys created after a
  // prefix delete are still distinguishable via matching prefix bumps above.
  bumpGeneration(prefixOrKey);
  if (perfEnabled()) perfInc("cacheInvalidations");
}

/**
 * Process-local single-flight cache loader.
 * Concurrent misses for the same key+generation share one promise.
 * Independent keys run concurrently.
 */
export async function cacheGetOrSet<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
): Promise<T> {
  const cached = cacheGet<T>(key);
  if (cached !== undefined) {
    if (perfEnabled()) perfCacheHit();
    return cached;
  }

  const gen = currentGeneration(key);
  const existing = inflightByKey.get(key) as Inflight<T> | undefined;
  if (existing && existing.generation === gen) {
    if (perfEnabled()) {
      perfCacheMiss();
      perfCoalesced();
    }
    return existing.promise;
  }

  if (perfEnabled()) {
    perfCacheMiss();
    perfLoaderStart(key);
    perfSingleFlightStart();
  }

  const startedGen = gen;
  let settle: (v: T) => void;
  let fail: (e: unknown) => void;
  const promise = new Promise<T>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });

  const entry: Inflight<T> = { promise, generation: startedGen };
  inflightByKey.set(key, entry as Inflight<unknown>);

  void (async () => {
    try {
      const value = await loader();
      // Only populate cache if this generation is still current.
      if (currentGeneration(key) === startedGen) {
        cacheSet(key, value, ttlMs);
      }
      settle!(value);
    } catch (err) {
      if (perfEnabled()) perfInc("failedComputations");
      fail!(err);
    } finally {
      // Do not clear a newer generation's in-flight entry.
      const cur = inflightByKey.get(key);
      if (cur && cur.generation === startedGen && cur.promise === promise) {
        inflightByKey.delete(key);
      }
      if (perfEnabled()) perfLoaderEnd(key);
    }
  })();

  return promise;
}

/** Test/bench helpers — no-ops for production call sites. */
export function __ttlCacheDebug() {
  return {
    size: store.size,
    inflight: inflightByKey.size,
    generations: Object.fromEntries(generationByKey),
    inflightKeys: [...inflightByKey.keys()],
  };
}

export function __ttlCacheResetForTests() {
  store.clear();
  generationByKey.clear();
  inflightByKey.clear();
}
