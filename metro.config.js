// Metro config on top of Expo's defaults.
//
// `expo-sqlite`'s web build imports its SQLite engine as a `.wasm` module, which
// Metro will not resolve unless wasm is a known asset extension. Without this the
// web bundle fails outright — see
// docs/adr/0004-sqlite-on-every-platform-including-web.md.
//
// Note this makes the web build *bundle*; making it *work* also needs
// cross-origin isolation headers (COOP/COEP) for SharedArrayBuffer, which is the
// web driver's ticket, not this one.
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

config.resolver.assetExts.push('wasm')

module.exports = config
