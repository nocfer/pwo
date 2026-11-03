# SQLite on every platform, including web

Status: accepted, amended by ADR-0005. MMKV still holds the in-flight Session. The app has no authentication at all.

Device-side aggregates (ADR-0002) need real queries over the full Log history, which MMKV
cannot provide — it is a key-value store, so every PR or consistency calculation would
mean scanning all sets in JavaScript. We use `expo-sqlite` on native and on web, behind a
narrow driver seam, with Repository contracts above it so features never see SQL.

Web support in `expo-sqlite` is alpha and needs Metro configured for wasm plus
`Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy:
credentialless`, which unlock the `SharedArrayBuffer` its OPFS storage requires. The web
build is deployed to GitHub Pages, which cannot set response headers — so a service worker
(`coi-serviceworker`) supplies them, a technique that also lays the groundwork for a PWA.
Cross-origin isolation is safe here because the app has no authentication (ADR-0005), so
there are no OAuth popups or iframes to break.

## Consequences

- MMKV remains only for the in-flight Session's state, which is deliberately not
  relational.
- If web alpha support proves unworkable, only the web driver is replaced (`wa-sqlite`
  over an IndexedDB VFS needs no headers). No queries or Repositories change — this is the
  reason the driver seam exists.
- The seam is also what makes an in-memory driver possible, so the data layer is testable
  without a device or a browser.
- LocalStore needs versioned schema migrations from the first release, since the database
  now holds the only copy of a detached user's data.
