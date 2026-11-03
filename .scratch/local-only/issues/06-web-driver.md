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

**Status:** ready-for-agent

- [ ] A browser driver implements the same contract as the device driver and passes the
      same shared conformance suite.
- [ ] Data written on web persists across a page reload and a browser restart.
- [ ] The deployed build on GitHub Pages works on a first visit with a cold cache.
- [ ] Schema migrations run on web exactly as on device.
- [ ] If the alpha wasm path is unusable, the fallback driver is swapped in without
      changing any Repository or query.
