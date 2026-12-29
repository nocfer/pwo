# SQLite on every platform, including web

Status: accepted, amended by ADR-0005 and ADR-0007 (the Kotlin app uses Room, on Android only). MMKV still holds the in-flight Session. The app has no authentication at all. Revised by ticket 06: no COOP/COEP service worker (see below).

Device-side aggregates (ADR-0002) need real queries over the full Log history, which MMKV
cannot provide — it is a key-value store, so every PR or consistency calculation would
mean scanning all sets in JavaScript. We use `expo-sqlite` on native and on web, behind a
narrow driver seam, with Repository contracts above it so features never see SQL.

Web support in `expo-sqlite` is alpha and needs Metro configured for wasm. It runs SQLite
in a worker over OPFS. Its docs also ask for `Cross-Origin-Opener-Policy` and
`Cross-Origin-Embedder-Policy` headers, but they exist only to unlock `SharedArrayBuffer`,
and `expo-sqlite` uses that only for its *synchronous* API. The Driver is async-only, so the
web build runs without cross-origin isolation (verified in Chromium against the exported
build, ticket 06). That matters because the web build is deployed to GitHub Pages, which
cannot set response headers. We do not add a header-supplying service worker
(`coi-serviceworker`). If a synchronous `expo-sqlite` API is ever needed on web, that
service worker becomes required. Cross-origin isolation would be safe then, because the app
has no authentication (ADR-0005).

## Consequences

- MMKV remains only for the in-flight Session's state, which is deliberately not
  relational.
- If web alpha support proves unworkable, only the web driver is replaced (`wa-sqlite`
  over an IndexedDB VFS needs no headers). No queries or Repositories change — this is the
  reason the driver seam exists.
- `expo-sqlite`'s OPFS storage holds an exclusive handle on the database file, so only
  one browser tab at a time can open the LocalStore. A second tab gets an error state.
- The seam is also what makes an in-memory driver possible, so the data layer is testable
  without a device or a browser.
- LocalStore needs versioned schema migrations from the first release, since the database
  now holds the only copy of a detached user's data.
