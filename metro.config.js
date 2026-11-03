// Metro config on top of Expo's defaults.
//
// `expo-sqlite`'s web build imports its SQLite engine as a `.wasm` module, which
// Metro will not resolve unless wasm is a known asset extension. Without this the
// web bundle fails outright — see
// docs/adr/0004-sqlite-on-every-platform-including-web.md.
//
// No COOP/COEP headers: `expo-sqlite` needs them only for its synchronous API,
// which the Driver does not use (ADR-0004).
const { getDefaultConfig } = require('expo/metro-config')

const config = getDefaultConfig(__dirname)

config.resolver.assetExts.push('wasm')

module.exports = config
