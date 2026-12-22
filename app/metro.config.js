const { getDefaultConfig } = require('expo/metro-config');
const path = require('node:path');

const config = getDefaultConfig(__dirname);
// The phone app packs the ideas and small paintings straight from the library beside this folder.
config.watchFolders = [...(config.watchFolders ?? []), path.join(__dirname, '../decks'), path.join(__dirname, '../art')];
// Pictures there still need React Native, which is only installed here.
config.resolver.nodeModulesPaths = [path.join(__dirname, 'node_modules')];

module.exports = config;
