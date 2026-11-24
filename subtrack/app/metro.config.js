// Expo's default Metro config, plus `.wasm` as an asset: expo-sqlite's web build (the
// localStorage shim the stores use in the web preview) loads its SQLite engine from one.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
config.resolver.assetExts = [...new Set([...config.resolver.assetExts, 'wasm'])];

module.exports = config;
