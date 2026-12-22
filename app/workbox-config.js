/**
 * PWA service worker for the Expo static web export.
 *
 * The entry bundle is ~5MB; Workbox's default 2MB cap silently drops it,
 * which leaves a cached HTML shell that can't boot after the first visit.
 */
module.exports = {
  globDirectory: "dist/",
  // Precache the shell + hashed assets. Route HTML pages use NetworkFirst
  // at runtime so redeploys are not pinned behind a stale precache.
  globPatterns: [
    "index.html",
    "**/*.{js,css,ico,json,png,jpg,jpeg,svg,webp,woff,woff2,ttf}",
  ],
  // Keep push-sw.js out of precache list, but load it into the controlling SW.
  globIgnores: ["**/*.map", "sw.js", "workbox-*.js", "push-sw.js"],
  swDest: "dist/sw.js",
  // Critical: without this, live PWA is controlled by Workbox with NO push listeners
  // even though /push-sw.js exists as a static file.
  importScripts: ["push-sw.js"],
  maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
  cleanupOutdatedCaches: true,
  skipWaiting: true,
  clientsClaim: true,
  ignoreURLParametersMatching: [/^utm_/, /^fbclid$/],
  navigateFallback: "index.html",
  navigateFallbackDenylist: [/^\/_expo\//, /\/api\//, /\.[a-zA-Z0-9]+$/],
  runtimeCaching: [
    {
      urlPattern: ({ request }) => request.mode === "navigate",
      handler: "NetworkFirst",
      options: {
        cacheName: "pages",
        networkTimeoutSeconds: 3,
        expiration: {
          maxEntries: 32,
          maxAgeSeconds: 60 * 60 * 24,
        },
      },
    },
    {
      urlPattern: /\/_expo\/static\//,
      handler: "CacheFirst",
      options: {
        cacheName: "expo-static",
        expiration: {
          maxEntries: 64,
          maxAgeSeconds: 60 * 60 * 24 * 365,
        },
      },
    },
    // Public results payload — NetworkFirst so offline viewing works after
    // at least one successful online load. Never cache ballot/voter APIs.
    {
      urlPattern: ({ url }) =>
        url.pathname === "/api/public/app-data" && !url.searchParams.has("fresh"),
      handler: "NetworkFirst",
      options: {
        cacheName: "election-app-data-v2",
        networkTimeoutSeconds: 5,
        expiration: {
          maxEntries: 16,
          maxAgeSeconds: 60 * 60 * 24 * 7,
        },
        cacheableResponse: {
          statuses: [0, 200],
        },
      },
    },
  ],
};
