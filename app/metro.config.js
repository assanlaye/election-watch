const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const projectRoot = __dirname;
const config = getDefaultConfig(projectRoot);

// Shared election rules live outside the Expo app root.
config.watchFolders = [path.resolve(projectRoot, "..", "shared")];

const defaultBlockList = Array.isArray(config.resolver.blockList)
  ? config.resolver.blockList
  : config.resolver.blockList
    ? [config.resolver.blockList]
    : [];

// Do not block node_modules/*/dist — that breaks react-native-web.
const exportDist = path
  .resolve(projectRoot, "dist")
  .replace(/[/\\]/g, "[/\\\\]");

config.resolver.blockList = [
  ...defaultBlockList,
  /[\\/]android[\\/].*/,
  /[\\/]ios[\\/].*/,
  new RegExp(`${exportDist}[/\\\\].*`),
];

// Keep health-check off on Windows — native watcher is already slow.
config.watcher = {
  ...config.watcher,
  healthCheck: {
    enabled: false,
  },
};

module.exports = withNativeWind(config, { input: "./src/global.css" });
