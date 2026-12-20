/** In-memory admin view cache. Cleared with the session so the next officer never sees the previous unit's screens. */

const store = new Map<string, unknown>();

export function readAdminViewCache<T>(key: string): T | null {
  if (!store.has(key)) return null;
  return store.get(key) as T;
}

export function writeAdminViewCache<T>(key: string, value: T) {
  store.set(key, value);
}

export function clearAdminViewCache() {
  store.clear();
}
