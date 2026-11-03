# 02: Exercises live on the device

**What to build:** This is the tracer bullet: the first entity to live entirely in the
LocalStore. It proves the whole path on the smallest surface. Test it in airplane mode:
create an Exercise, rename it, delete another, force-quit, reopen, and everything is as
you left it. No request is attempted at any point.

A fresh install starts with no Exercises. There are no built-in Exercises any more, so
users create their own and the `builtin` source stops existing. Ids are client-minted
UUIDs, so an Exercise has its final id the moment it is created.

The Exercise list is now local, so the network-era pieces around it go: catalog
pagination ("load more"), the Exercise-name cache, and lookups that only worked if the
right page had been fetched. Resolving an Exercise's name becomes a plain lookup.

This ticket also sets the pattern the next tickets reuse:
- the shape of a Repository over the driver seam. Repositories are concrete modules,
  tested on the in-memory driver, with no extra interface in front of them.
- how readers learn that data changed. This replaces the version-counter refetches.

Programs, Logs and progress keep using the old path for now.

**Blocked by:** None (can start immediately; 01 is done).

**Status:** ready-for-human

- [x] Exercise reads and writes go to the LocalStore on every platform the app supports,
      with no network call on either path and no sign-in check.
- [x] A fresh install has an empty Exercise list, and nothing in the Exercise path
      refers to a `builtin` source.
- [x] Exercise ids are client-minted UUIDs. No temporary ids are created and no creation
      path can produce an empty id.
- [x] Exercises survive a force-quit and an app restart.
- [x] Screens learn about Exercise changes through the new change signal, not a version
      counter or a full refetch.
- [x] Every Exercise is resolvable by id with no pagination. "Load more" and the name
      cache are gone from the Exercise path.
- [x] The Exercises Repository is tested through its own interface on the in-memory
      driver: create, rename, delete, list.
- [x] Screens are unchanged apart from removing pagination UI.

## Comments

**Implemented** in `53c76c0` (`feat(exercises): Exercises live on the device`). Awaiting
human review and an airplane-mode run on a device.

What landed:

- Migration 2 creates `exercises` (`id`, `name`, `category`, `icon`, `created_at`,
  `updated_at`) with a case-insensitive unique index on `name`.
- `lib/repositories/exercises.ts` provides `list`, `create`, `update`, `remove(ids)` and
  `subscribe`. `DataContext`'s Exercise actions are now one Repository call each. The
  Exercise API endpoints, pagination / "load more", the name cache, Exercise temp ids,
  the Exercise branches of the offline queue (stale queued Exercise entries are dropped
  on load), the `auth.currentUser` gate and Exercise `builtin` handling are gone.
- `useExerciseNames()` is a plain id → name lookup over the whole list. It takes no
  arguments any more.

Patterns for 03, 04, 05 and 08:

- **Repository shape.** A concrete module: `createXRepository(driver)` returns an
  object, and its type is `ReturnType<typeof createXRepository>`. There is no interface
  in front of it. It owns its invariants: validation and uniqueness run inside the same
  `driver.transaction` as the write. Rows map to domain types in one `toX(row)`, and
  writes use `RETURNING *` to produce the result.
- **Change signal.** `lib/repositories/changes.ts` provides `createChangeSignal()`. A
  Repository exposes `subscribe` and calls `notify()` after every committed write, and
  never on a refused one. Readers use `useLiveQuery(repository, read)` from
  `context/RepositoryContext.tsx`, which re-reads on every signal. `read` must be stable
  (module level, or `useCallback`). A failed read is thrown during render. Ordering of
  overlapping re-reads relies on the Driver serialising operations (`drivers/base.ts`
  mutex).
- **Ids.** `uuid.v4()` from `expo-modules-core`, which is already installed through
  `expo` and is native on iOS and Android. On web it uses `crypto.randomUUID`. Mint ids
  inside the Repository's `create`, never in screens. `vitest.setup.ts` mocks it with
  Node's `crypto.randomUUID`.
- **Tests.** Test through the Repository's own interface on `createTestLocalStore()`
  (`__tests__/helpers/localStore.tsx`). The template is
  `__tests__/lib/repositories/exercises.test.ts`.

Deferred or worth knowing:

- **Web:** the criterion holds through the code path, but web has no working driver
  until ticket 06. Until then the LocalStore reports `error` on web, so the list is
  empty and saves throw "LocalStore failed to open".
- **Force-quit survival** comes from SQLite's file storage and idempotent migrations.
  The vitest `expo-sqlite` shim drops data on close, so this is not unit-tested. Check
  it on a device.
- `canSafelyDelete` still checks Exercise deletion against the Programs in memory.
  Ticket 03 moves that integrity into the store. Its unused `exercises` parameter was
  removed.
- `UnifiedDataManager`'s `item.source === 'builtin'` guard and the "Built-in" source
  filter in `FilterControls` are shared with Programs. They can't match an Exercise, and
  they go in ticket 03.
- Programs fetched from the API still reference server Exercise ids, which the empty
  LocalStore doesn't have, so their Blocks show raw ids until ticket 03.
- `import/preview.tsx` still passes `id: ''` for **Programs**. That is ticket 03's
  empty-id bug.
- `Exercise.source` is always `'user'`; no column stores it. `ExerciseSource` keeps
  `'pt'` because CONTEXT.md mentions trainer-supplied Exercises. Add a column if that
  ever ships.
