// Metro behöver se ../shared (logik som delas med webbappen). Importeras som @shared/<modul>
// via "paths" i tsconfig.json, som Expo läser automatiskt.
const path = require("path");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.watchFolders = [...(config.watchFolders ?? []), path.resolve(__dirname, "../shared")];
// shared/ har inga egna paket: allt löses från appens node_modules.
config.resolver.nodeModulesPaths = [path.resolve(__dirname, "node_modules")];

module.exports = config;
