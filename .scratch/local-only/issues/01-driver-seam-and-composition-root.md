# 01 — Driver seam, migrations, and composition root

**What to build:** The foundation every later ticket stands on, with no user-visible
change. A narrow driver contract (query, exec, transaction, migrate) with two
implementations — SQLite on device, and in-memory for tests — plus a versioned migration
runner and a composition root that selects a driver at startup and exposes Repositories
through a provider, the way `DataProvider` and `AuthProvider` already work.

Nothing in the app consumes this yet. It is deliberately prefactoring: the point is that
from here on, data-layer work is testable without a device or a browser (see
`docs/adr/0004`).

**Blocked by:** None — can start immediately.

**Status:** ready-for-human

- [x] A driver contract exists with a device SQLite implementation and an in-memory
      implementation, and the test suite runs the same tests against both.
- [x] Schema migrations are versioned and run automatically on startup; a fresh install
      and an upgrade both reach the same schema.
- [x] A migration failure leaves the LocalStore untouched rather than half-migrated.
- [x] A composition root selects the driver and builds Repositories; a provider exposes
      them, and a test helper can wrap any component with an in-memory-backed provider.
- [x] No feature code imports a driver or SQL directly — Repositories are the only
      app-facing contract.
- [x] The app builds and behaves exactly as before; nothing consumes the new layer yet.

## Comments

**Implemented** — `feat(data): driver seam, migrations, and LocalStore composition root`.
Awaiting human review; nothing here is consumed by the app yet.

What landed:

- `lib/db/driver.ts` — the seam: `query`, `exec`, `script`, `transaction`, `close`.
  `lib/db/drivers/base.ts` holds the engine-independent half (a mutex, so a transaction
  keeps the connection across `await` boundaries, and BEGIN/COMMIT/ROLLBACK), so an engine
  adapter is only a mapping.
- Two implementations — `drivers/sqlite.ts` (`expo-sqlite`) and `drivers/memory.ts`
  (`node:sqlite`) — both run through one shared conformance suite,
  `__tests__/lib/db/driverContract.ts`.
- `lib/db/migrations.ts` — versioned, append-only list; the whole pending batch (the
  bookkeeping table included) runs in one transaction, so a failure rolls back to the
  previous version and a failure on a fresh install leaves nothing behind.
- `lib/db/localStore.ts` — the composition root; `context/RepositoryContext.tsx` exposes
  Repositories at the app root; `__tests__/helpers/localStore.tsx` wraps any component
  with an in-memory-backed provider.
- An eslint `no-restricted-imports` rule stops `app/`, `components/`, `hooks/`, `context/`
  and `lib/` (outside `lib/db` and `lib/repositories`) from importing a driver.

Notes for review:

- The conformance suite covers the `expo-sqlite` **adapter** by putting a real SQLite
  engine behind expo's API (`__mocks__/expo-sqlite.ts`) — the native module cannot load
  under vitest. Expo's own native binding is therefore only exercised on a device.
- `metro.config.js` is new: `expo-sqlite`'s web build imports `.wasm`, which broke
  `expo export -p web` outright. This is the minimum to keep the web build green — the
  cross-origin-isolation headers that make SQLite actually *work* on web remain ticket 06.
- Migration 1 creates a `meta` key/value table (the LocalStore's own bookkeeping: sync
  cursor, device-local owner id) so the composition root exposes one real Repository. The
  aggregate Repositories arrive with 02–05.
- `Driver` and `Migration` are now load-bearing data-layer nouns absent from `CONTEXT.md`'s
  Data section — worth a `/domain-modeling` pass.

**Carried over to the local-only effort (2026-11-03).** Everything above still holds. The
`meta` table no longer needs to hold a sync cursor or a device-local owner id: there is
no Backend and no account to attach (see `docs/adr/0005`).
