# 03: Programs live on the device

**What to build:** Programs move into the LocalStore the same way Exercises did in
ticket 02. Authoring, editing, deleting and importing a Program (including by QR) works
in airplane mode and survives a force-quit.

A Program is a flat, ordered list of Blocks, which is what the code already does.
Ticket 02's mechanisms carry this ticket. If it needs a new one, that is the finding to
report.

Integrity becomes the LocalStore's job: deleting an Exercise that a Program still uses
is refused by the store, and the screen shows that refusal. Today the dependency check
runs against whatever happens to be loaded in memory.

The leftover Challenge code is deleted. The generator was already removed, but its
types, validation short-circuits, dependency checks and list filters remain. This
ticket also removes the `builtin` source for Programs.

Two existing bugs go away with this move and must stay fixed:
- A Program created with no network gets an empty id, so it collides with the next one.
- A Program that uses an Exercise outside the first catalog page fails to save, with an
  error saying the Exercise "no longer exists".

**Blocked by:** 02.

**Status:** ready-for-human

- [x] Program reads and writes go to the LocalStore, with no network and no sign-in check
      on either path.
- [x] Program ids are client-minted UUIDs. Creating two Programs in a row with no network
      gives two distinct Programs.
- [x] A Program that uses any existing Exercise saves, whatever order the Exercises were
      created in.
- [x] Deleting an Exercise that a Program uses is refused by the LocalStore, and the
      user is told which Programs use it.
- [x] Importing a Program by QR saves it locally with no network.
- [x] Turning a Program's default rest off, or setting it to 0, persists as off/0 after a
      reopen. It does not come back as 60 seconds.
- [x] No Challenge or `builtin` code paths remain for Programs.
- [x] The Programs Repository is tested through its own interface on the in-memory driver.
- [x] The `useDataContext` / `useDataActions` surface for Programs keeps its shape, and
      no screen is rewritten.

## Comments

**Implemented** in `feat(programs): Programs live on the device`. Awaiting human review
and an airplane-mode run on a device.

What landed:

- Migration 3 creates `programs` and `program_blocks` (schema below).
  `lib/repositories/programs.ts` provides `list`, `create`, `update`, `remove(ids)` and
  `subscribe`, following ticket 02's template. DataContext reads Programs with
  `useLiveQuery`, and each Program action is one Repository call. Gone: the Program API
  endpoints, `lib/mappers/workout.ts` (with the `?expand` hack and the `?? 60` rest
  defaults), temp ids, the auth/API-availability gate, the `builtin` guards, and the
  whole offline queue (`lib/syncQueue.ts`), which only ever held Program writes.
- Integrity: `exercises.remove` refuses inside its transaction while any Program uses
  one of the Exercises, with a message naming them (`Squat is used by "Leg Day",
  "Core"`). The foreign key backs this up on both drivers (both already set
  `PRAGMA foreign_keys = ON`, and the conformance tests cover it). `lib/dependencyChecker.ts`
  and `DependencyErrorModal` are deleted. The edit screen shows the refusal as an error
  toast. In the Library list it arrives after the undo-toast countdown, and the row
  comes back.
- Fixed: rest 0 and rest off round-trip (ProgramForm no longer falls back to 60, and the
  mapper is gone). ProgramForm no longer pre-checks Exercise ids; the store owns that
  now. `id: ''` is gone, and a falsy id always creates.
- One `validateProgram(unknown)` in `lib/validation.ts` serves the form, QR decode and
  the Repository. `validateProgramData` and the `warmup`/`rest` block types are gone.
- Challenge residue is deleted (`ChallengeConfig`, `EnhancedChallenge*`,
  `ChallengeProgress`, the `Session` type, `'challenges'`, filters, `isChallenge`), as
  are `builtin` (types, source badge, list item, FilterControls' Source filter, which
  would have matched everything) and `assets/data/*.json`.

**Schema (for 04's Logs and 08's Backup):**

```
programs(id TEXT PK, name, description, initial_warmup_seconds INT NULL,
         default_rest_seconds INT NULL, created_at, updated_at)
program_blocks(program_id → programs ON DELETE CASCADE, position INT,
               exercise_id → exercises (RESTRICT), sets INT NULL,
               target_reps TEXT NULL, rest_between_sets TEXT NULL,
               duration_seconds INT NULL, note TEXT NULL,
               PRIMARY KEY (program_id, position))
```

`target_reps` and `rest_between_sets` hold JSON (a number or a per-set array). NULL
means absent: `default_rest_seconds` NULL is "rest off" and 0 is 0. An update replaces
all of a Program's Blocks. Blocks have no ids of their own; a Log that needs to point
at a Block should use (program id, position) or, better, copy what it needs, since
Programs can be edited after the fact. A Backup restore must insert Exercises before
Programs, because of the foreign key.

**New mechanism (finding):** QR import across devices. Exercise ids are per-device
UUIDs, so with the foreign key every QR code from another phone would have been
refused. The share payload now carries each Block's `exerciseName`.
`importSharedProgram` (`lib/utils/programShare.ts`) keeps a Block's id when this device
has it, otherwise matches by case-insensitive name, otherwise creates the Exercise. It
creates nothing unless every Block resolves. DataContext gained one action for it,
`importProgram`. The profile "export" uses the same payload; ticket 08 replaces it.

Deferred or worth knowing:

- `syncState`, `lastSyncAt`, `pendingMutations` and `retrySync` stay on the DataContext
  surface as constants (`idle`, `null`, `[]`, no-op) so the banner, sync chip and
  pending dots compile. Ticket 09 deletes them along with those components.
  `PendingMutation` remains for the same reason.
- `completeSession`/`recordWorkout` and `useProgramProgress` still send the
  (now local) Program id to the server. Expected until tickets 04 and 05.
- Programs fetched from the server before this ticket are not migrated (fresh start,
  per ADR-0005).
- `components/ui/Badge.tsx` keeps an unused `builtin` tone. It is a design-kit primitive
  outside the Program path.
- Force-quit survival rests on SQLite file storage, as in 02. Check it on a device.

