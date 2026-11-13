module.exports = {
  globDirectory: "dist/",
  globPatterns: ["**/*.{js,css,html,ico,json,png,jpg,jpeg,svg,webp,woff,woff2,ttf}"],
  swDest: "dist/sw.js",
  ignoreURLParametersMatching: [/^utm_/, /^fbclid$/],
  skipWaiting: true,
  clientsClaim: true,
};
