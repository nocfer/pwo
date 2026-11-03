# 08: Backup to a file and restore

**What to build:** With no Backend, the device holds the only copy of a user's history.
So the user can export everything (Exercises, Programs and Logs) to one file from the
profile screen, and restore from that file on the same or another device. A lost or
wiped phone then costs nothing more than whatever happened since the last backup.

Restoring into a LocalStore that already has data is a union, not an overwrite. Ids are
UUIDs, so a record present in both places is the same record, and nothing is duplicated.
Logs are immutable, so a Log already present is kept as is.

The file carries a format version, so a newer app can read backups from an older one and
an older app refuses a newer backup clearly instead of half-importing it.

Today's profile export writes a JSON file that the app can't read back. This replaces it.
Sharing a single Program by QR stays a separate flow.

**Blocked by:** 03, 04.

**Status:** ready-for-human

- [ ] The user can export all Exercises, Programs and Logs to a single file from the
      profile screen, on every supported platform.
- [x] Restoring that file on a fresh install reproduces the same Exercises, Programs,
      history and progress.
- [x] Restoring into a LocalStore that already has data adds what's missing and never
      duplicates or drops records.
- [x] A restore is all-or-nothing: a corrupt or unreadable file leaves the LocalStore
      untouched and tells the user why.
- [x] Backups carry a format version. A backup from a newer format is refused with a
      clear message.
- [x] Export → restore round-trips are tested on the in-memory driver.

## Comments

**Implemented** in `feat(backup): back up to a file and restore as a union` and
`fix(backup): apply renames before matching names; refuse repeated ids`. The first box
is left open until someone checks it on a device and on web.

What landed:

- `lib/repositories/backup.ts` contains `createBackupRepository`, exposed as
  `repositories.backup`. `create()` returns the file contents as a string.
  `restore(contents)` returns how many Exercises, Programs and Logs it added or replaced.
  It works on strings only, so no file I/O is needed to test it.
- **Change signals.** `createRepositories` now creates the three change signals and
  passes each one to its Repository through a new optional second parameter
  (`createXRepository(driver, changes = createChangeSignal())`), and to the Backup. After
  a commit, a restore notifies each Repository it wrote to, and nothing else. There is no
  event bus. `changes.ts` also exports a `ChangeSignal` type.
- `programs.ts` now exports `insertBlocks` and `programValues` so the restore can reuse
  them. The Log and Exercise INSERT statements are copied rather than shared, because
  ticket 05 was editing `logs.ts` at the same time. Fold them together in 09 if that's
  worth doing.
- `lib/backupFile.ts` handles file I/O on native, and `lib/backupFile.web.ts` on web.
  - iOS: writes the file to the cache, then opens the share sheet (`Share.share({ url })`),
    where "Save to Files" is one of the options.
  - Android: the user picks a folder (SAF, `Directory.pickDirectoryAsync`) and the file
    is written there.
  - Restore on iOS and Android uses `File.pickFileAsync()`.
  - Web: saving is a Blob download, and restore uses `<input type=file>`.
  - Cancelling returns `false`/`null`. `expo-file-system` (~55.0.10) was already
    installed as a dependency of `expo`. It is not in `package.json`.
- `app/(tabs)/profile.tsx`: the "Export data (JSON)" row is replaced by **Back up** and
  **Restore**. Restore shows the counts it added, or the reason it refused.
- `validateExercise`/`validateProgram` now refuse a `name` that isn't a string. Before
  this, such a name passed validation without any error.

**File format, version 1.** A single JSON object:

```
{ "format": "pwo-backup", "version": 1, "createdAt": ISO,
  "exercises": [Exercise without source],      // id, name, category?, icon?, createdAt, updatedAt
  "programs":  [Program without source],       // id, name, description?, initialWarmup?,
                                               // defaultRestBetweenExercises?, blocks, createdAt, updatedAt
  "logs":      [Log] }                         // as types/log.ts
```

The file uses the domain types, not table rows, so a schema migration does not change
the format. If the format ever changes, bump `BACKUP_VERSION` and keep reading the older
versions. A file whose version is higher than this build knows is refused with: "made by
a newer version of PWO … Update the app".

**Merge rules.** The whole restore is checked first and then written in one transaction:

- Records are matched by id. A Log that is already present is kept as is.
- When an Exercise or Program exists on both sides, the one with the later `updatedAt`
  wins. A newer Program replaces the local Program's Blocks. If the newer version of an
  Exercise would take a name that another local Exercise already has, the Exercise keeps
  its local version.
- If a backup Exercise has an id this device doesn't know, but its name matches a local
  Exercise (case-insensitive), it is merged into the local Exercise. The restored
  Program Blocks and Log Sets then point at the local Exercise, so history and PRs line
  up. Log Sets keep their `exerciseName` snapshot.
- Exercises whose ids are already known are applied before unknown ones. This way, a
  rename on the other device frees its old name before names are matched.
- Programs are matched by id only. A backup Program with a new id but the same name as a
  local one becomes a second Program.
- A file is refused before anything is written if it is not JSON, is not a PWO backup,
  repeats an id, has an invalid Exercise or Program, has a Block whose Exercise is
  missing from the backup, or has a malformed Log, Set or date. The error names the
  record, for example "Exercise 3".

Tests: `__tests__/lib/repositories/backup.test.ts` (17 cases) cover the round trip into
an empty store, the union with no duplicates (including a second restore of the same
file), the namesake merge, the newer side winning, a rename before a namesake, the
change signals, the newer-version refusal, and ten corrupt-file cases that each leave
the store untouched.

**Needs a human on device and web:**

- iOS: Back up, choose "Save to Files", then Restore from that file after a reinstall.
  Confirm the counts, the Programs, and that Progress shows the restored Logs.
- Android: Back up into a chosen folder (e.g. Downloads), then Restore. Check that the
  picker can see the `.json` file.
- Web: Back up downloads `pwo-backup-YYYY-MM-DD.json` and Restore reads it back.
  Cancelling the file dialog should leave the screen usable; this relies on browsers
  that support the input `cancel` event.
- Restore a file that has been edited by hand, or is from another app: it should show a
  clear reason and change nothing.
- Known gap: `create()` makes three reads, not one transaction (marked `ponytail:`). If a
  Program is edited and an Exercise deleted between those reads, the Backup can refer to
  an Exercise it doesn't contain, and restoring that file is refused. This can't happen
  from the profile screen alone.
