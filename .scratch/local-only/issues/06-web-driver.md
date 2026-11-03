# 06: Web driver

**What to build:** The published web build keeps its data in the browser, using the same
LocalStore path as native. This needs a browser implementation of the driver contract
from ticket 01, backed by SQLite compiled to WebAssembly. The bundler has to serve wasm,
and a service worker has to supply the `Cross-Origin-Opener-Policy` and
`Cross-Origin-Embedder-Policy` headers that its storage needs. The deploy target is
GitHub Pages, which can't set response headers itself (see `docs/adr/0004`).

Web support in the SQLite package is alpha. If it proves unworkable, the intended
fallback is to replace only this driver with a browser SQLite over an IndexedDB VFS,
which needs no special headers. No Repository or query changes in that case.

This can run in parallel with tickets 03–05.

**Blocked by:** 02.

**Status:** ready-for-human

- [ ] A browser driver implements the same contract as the device driver and passes the
      same shared conformance suite. *(Partial: same adapter, and the suite passes against
      it via the node-sqlite mock. The real wasm engine got only the browser probe below.)*
- [x] Data written on web persists across a page reload and a browser restart.
- [ ] The deployed build on GitHub Pages works on a first visit with a cold cache.
- [x] Schema migrations run on web exactly as on device.
- [ ] If the alpha wasm path is unusable, the fallback driver is swapped in without
      changing any Repository or query. *(Not needed: the wasm path works.)*

## Comments

**What landed**

- **The web driver is the existing `expo-sqlite` adapter** (`lib/db/drivers/sqlite.ts`),
  unchanged. On web, expo-sqlite runs wa-sqlite in a dedicated worker over OPFS (an
  `AccessHandlePoolVFS`).
- **No COOP/COEP headers and no service worker.** expo-sqlite's docs ask for the headers
  "to allow SharedArrayBuffer". In its source (`web/WorkerChannel.ts`), SharedArrayBuffer is
  used only by `invokeWorkerSync`, the synchronous API. The async path is plain
  `postMessage`, and OPFS sync access handles work in a worker without cross-origin
  isolation. The Driver is async-only, so the headers are unnecessary. Persistence was
  verified without them (see below). Skipping `coi-serviceworker` also avoids its forced
  reload on the first visit, and Safari doesn't support COEP `credentialless` anyway. No
  Metro middleware for dev either. ADR-0004 and the comment in `metro.config.js` are
  updated to match.
- **Fixed a real export bug.** `expo export -p web` produced a worker that crashed on start
  with `Requiring unknown module`. Cause: `@expo/metro-config` 55 (`extractCommonChunk`,
  still unfixed in 55.0.27) moves modules shared by two async chunks into `__common.js`, and
  it treats the worker entry as one of those chunks. The lazily imported sqlite driver chunk
  and the worker shared `WorkerChannel`, so it was hoisted into `__common.js`, which only the
  page loads. Fix: `openDeviceDriver` moved from `localStore.ts` into
  `lib/db/drivers/device.ts`, which keeps the lazy import for native and tests, and
  `device.web.ts`, which imports statically so expo-sqlite sits in the entry chunk and the
  worker bundle stays whole.

**How it was verified**

- `npx expo export -p web`: `dist` contains the worker bundle and the `wa-sqlite` wasm, both
  under the `/pwo` base URL, with no `__common.js`. Every module the worker requires is
  defined inside it.
- Headless Chromium (Playwright) against the exported `dist`, served under `/pwo/` by a
  local GitHub-Pages-like static server, with a fresh profile (cold cache). A temporary,
  uncommitted hook exposed the opened LocalStore. Each load inserted rows and ran a
  transaction. Row counts carried over from the first visit (1) to after a reload (3) to
  after a full browser restart (5). `schemaVersion` was 1 and the migration tables were
  present. Results were the same with and without COOP/COEP headers. `expo start --web`
  (dev) passed the same probe with no headers.
- The conformance suite still covers the adapter through the node-sqlite mock. The real
  wasm engine was exercised in the browser by the probe (query, exec, script, transaction),
  not by the full suite.

**Findings for a human**

- Check the real GitHub Pages deploy (`npm run deploy`) in a real browser, on a first visit
  and after a reload. This is why the "first visit with a cold cache" box is unticked:
  only a local stand-in was tested.
- Safari and Firefox are unverified. Playwright's WebKit build here didn't match its
  version, and installing browsers was out of bounds.
- **Only one tab at a time.** Opening a second tab fails with
  `NoModificationAllowedError` from `createSyncAccessHandle`, because the VFS holds
  exclusive handles. The app shows the LocalStore error state instead of crashing. Decide
  whether to add a "PWO is open in another tab" message. This ticket doesn't cover it.
- `PRAGMA journal_mode = WAL` silently stays `delete` on web (the VFS has no shared
  memory). This is harmless.
- The `device.web.ts` workaround is fragile. If a lazy chunk ever shares a module with the
  SQLite worker again, the exported worker breaks silently. A quick check after an export:
  `dist/_expo/static/js/web/` must contain no `__common-*.js` alongside the `worker-*.js`.
- Schema upgrades on web (from an older version) are untested; only a fresh install to v1
  was run.
- Unrelated and pre-existing: the web app fetches `/` (outside `/pwo`), which returns 404 on
  Pages. I didn't trace its source; it isn't SQLite's.
