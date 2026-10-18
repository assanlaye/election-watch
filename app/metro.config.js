const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

/** Escape regex metacharacters, then reintroduce cross-platform separators. */
function nativeDirBlockPattern(dirName) {
  const resolved = path.resolve(__dirname, dirName);
  const escaped = resolved
    .split(/[/\\]/)
    .map((segment) =>
      segment ? segment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") : "",
    )
    .join("[/\\\\]");
  // Absolute Unix paths yield a leading empty split segment → leading "[/\\\\]".
  return new RegExp(`${escaped}[/\\\\].*`);
}

// Native build trees are huge on Windows and break Metro watch mode.
config.resolver.blockList = [
  ...(config.resolver.blockList ?? []),
  nativeDirBlockPattern("android"),
  nativeDirBlockPattern("ios"),
];

config.watcher = {
  ...config.watcher,
  healthCheck: {
    enabled: true,
    interval: 30000,
    timeout: 10000,
  },
};

module.exports = withNativeWind(config, { input: "./src/global.css" });
