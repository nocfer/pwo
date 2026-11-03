# 09: Contract: delete the Backend path

**What to build:** This is the contract half of the expand–contract move. Every entity
lives in the LocalStore by now, so the old network path is dead code. It still shapes how
people read the codebase, and still tempts the next change into using it. This ticket
removes it.

What goes:
- the API module and its configuration, and the OpenAPI document
- the offline write queue, with its replay, reconcile and temporary-id machinery
- the offline banner, the sync chip and the "pending" dots on list items
- network-status checks and API-availability gating
- the mappers that translated server shapes (the server called Programs "workouts")
- API error kinds in the UI
- the state that only existed to talk to a server: version counters, last-new-PR and
  last-completed slots, and the session id that nothing reads

Afterwards nothing in the app knows a server ever existed, and connectivity affects
nothing at all. This is a deletion, not a change: the app behaves the same before and
after.

**Blocked by:** 03, 04, 05, 06, 07.

**Status:** ready-for-human

- [x] No module in the app makes a network request for app data, and the API module no
      longer exists.
- [x] No code branches on connectivity, API availability or sync state.
- [x] Temporary ids and their reconciliation are gone. Every id is a client-minted UUID.
- [x] The offline banner, sync chip and pending indicators are gone from every screen.
- [x] No mapper or type describes a server shape.
- [x] The full test suite passes and the app behaves identically to before this ticket.

## Comments

**Implemented** in `6b50caa`, `6294f42`, `2142ceb`, `4916b0d` (code) and `02388a2` (docs).
About 5,900 lines deleted, roughly 1,100 of them code. The first box stays open
because `openapi.json` is still in the tree (see below).

What went:

- The offline banner, the sync chip and the pending dots (`usePendingIds`, through
  `UnifiedDataManager` → `DataList`/`SearchableList`/`ProgramListItem`). Also the
  DataContext stubs (`isOnline`, `syncState`, `lastSyncAt`, `pendingMutations`,
  `retrySync`), `useSyncStatus` and `hooks/useNetworkStatus.ts`. Nothing reads
  connectivity now.
- The `Banner` and `Dot` primitives (only the offline banner and the pending dots used
  them), the `offlineBg`/`offlineBorder` theme colours, `ErrorScreen`'s unused `onRetry`
  and `hasOfflineCopy`, and Badge's `builtin` tone.
- Dead `components/auth/*`, left behind by 07.
- Types: `PendingMutation`, `SyncState`, `EnhancedData*`, `EnhancedExercise`, the
  `Import*`/`Conflict*` types and all of `types/storage.ts`. The Exercise type lost
  `description`, `instructions`, `media`, `createdBy` and `deletedAt`, which no table
  stores. `validateExercise` checks only what is stored (name, category, icon).
- The profile's "Rest settings sync is coming soon" now reads "This preference is coming
  soon", the same as its neighbour.
- Backup now shares `insertExercise` (exercises.ts) and `insertLog` (logs.ts) instead of
  copying the INSERTs.
- Docs: deleted the server-era scan docs (`api-contracts`, `breaking-changes`,
  `architecture`, `data-models`, `project-overview`, `source-tree-analysis`,
  `project-scan-report.json`). Their content was API, Firebase and sync throughout, so
  trimming would have left nothing. `development-guide.md` lost its Firebase, env and API
  sections. `docs/index.md` is now a short index. `README.md` is the stock Expo readme
  and had nothing about the server.

**Undo-delete fix.** `exercises.removalRefusal(ids)` returns the message `remove` would
refuse with, or null. `remove` uses the same read inside its transaction. The Library
list commits any delete still on its undo countdown, then asks this read before it
shows the undo toast, so a used Exercise gets the error toast straight away.
Tests are in `__tests__/lib/repositories/programs.test.ts`, under "Exercises a Program uses".

**For a human:**

- Uninstall netinfo; nothing imports it:
  `npm uninstall @react-native-community/netinfo`.
- Remove from `.env` (gitignored): `EXPO_PUBLIC_API_BASE_URL`, `EXPO_PUBLIC_API_TIMEOUT`,
  `EXPO_PUBLIC_API_ENABLED` and the six `EXPO_PUBLIC_FIREBASE_*` keys. Nothing reads any
  of them.
- `openapi.json` is still there, because it has uncommitted edits. Delete it once those
  are resolved. That closes the first box.
- There is no `fetch(` and no other network call in app code.
- The `design_handoff_*` folders still describe the offline/sync design. They are design
  artifacts, and this ticket left them alone.
- A refused bulk delete still clears the selection, as before.
- Check on a device: delete a used Exercise from the Library and confirm the error toast
  appears with no undo toast and the row stays.


**Coordinator:** `openapi.json` deleted with the user's go-ahead. `@react-native-community/netinfo` was uninstalled in `chore(deps): drop @react-native-community/netinfo`.
