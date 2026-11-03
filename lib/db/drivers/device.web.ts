/**
 * Static on web, not lazy like `device.ts`. A lazy import puts `expo-sqlite` in
 * an async chunk, and `expo export` (@expo/metro-config 55, `extractCommonChunk`)
 * then hoists the modules that chunk shares with the SQLite worker into
 * `__common.js` — which only the page loads, so the worker dies on start with
 * "Requiring unknown module". Keeping `expo-sqlite` in the entry chunk leaves
 * the worker bundle whole. Drop this file once `extractCommonChunk` skips
 * worker chunks upstream.
 */
export { createSQLiteDriver as openDeviceDriver } from '@/lib/db/drivers/sqlite'
