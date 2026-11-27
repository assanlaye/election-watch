const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");
const { withNativeWind } = require("nativewind/metro");

const config = getDefaultConfig(__dirname);

// Shared election rules live outside the Expo app root.
config.watchFolders = [path.resolve(__dirname, "..", "shared")];

// Native build trees are huge on Windows and break Metro watch mode.
config.resolver.blockList = [
  ...(config.resolver.blockList ?? []),
  new RegExp(
    `${path
      .resolve(__dirname, "android")
      .replace(/[/\\]/g, "[/\\\\]")}[/\\\\].*`,
  ),
  new RegExp(
    `${path.resolve(__dirname, "ios").replace(/[/\\]/g, "[/\\\\]")}[/\\\\].*`,
  ),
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
