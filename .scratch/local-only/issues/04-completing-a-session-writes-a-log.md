# 04: Completing a Session writes a Log

**What to build:** Finishing or ending a Session appends an immutable Log to the
LocalStore in one transaction. Only then is the in-flight Session state cleared from
MMKV. A finished workout is durable the instant it finishes, with no network involved.

This fixes a live data-loss bug. Today the in-flight state is wiped as soon as the
Session completes, before the save to the server resolves. If the save fails, the user
sees a toast and the workout is gone.

Timed holds are recorded as Sets with their duration. Today they are skipped. Workout
history reads from the LocalStore.

Logs are append-only: nothing edits or deletes one. Completion should have one owner,
which turns a finished Session's state into a Log and writes it. That logic lives in a
screen effect today.

**Blocked by:** 02.

**Status:** ready-for-human

- [x] Completing or ending a Session writes a Log to the LocalStore before the in-flight
      Session state is cleared. A force-quit right after completion loses nothing.
- [x] If writing the Log fails, the in-flight Session is kept so it can be retried. It is
      not discarded.
- [x] Both rep Sets and timed-hold Sets are recorded, with weight, reps or held duration,
      and each Set keeps its own completion time.
- [x] A Session with no completed Sets writes no Log.
- [x] Workout history reads from the LocalStore and needs no network or sign-in.
- [x] Nothing in the app edits or deletes a Log.
- [x] Session completion is tested as finished Session state in, Log out, on the
      in-memory driver, without rendering the session screen.

## Comments

**Implemented** in `feat(logs): completing a Session writes a Log`, plus a follow-up
fixing code-review findings. Awaiting human review and a force-quit run on a device.

Coordinator decisions followed: a Log is a snapshot, not a pointer. Completion is
idempotent through the Session's id. Completion has one owner. Workout history is
handled as noted below.

What landed:

- Migration 4 creates `logs` and `log_sets` (schema below).
  `lib/repositories/logs.ts` provides `append(log)`, `list({ from, to })` and
  `subscribe`. It has no update or remove, so nothing in the app can edit or delete a
  Log.
- `lib/completeSession.ts` is the one owner of completion. Its contract is: finished
  `WorkoutState` in → Log → `logs.append` → only then clear MMKV. The clear is skipped
  when MMKV already holds a different Session. It refuses a Session that isn't finished.
  A Session with no completed Sets writes no Log, and is still cleared. Tests in
  `__tests__/lib/completeSession.test.ts` run on the in-memory driver.
- `useWorkoutPersistence` mirrors every state to MMKV, finished state included. It no
  longer clears anything, which fixes the data-loss bug. `readPersistedWorkout` keeps a
  finished Session instead of discarding it, and `useResumableWorkout` ignores one. The
  mini-bar already hides an `isCompleted` state, and the Live Activity ends on the
  in-memory `isCompleted`. Deferring the clear therefore shows nothing stale.
- Retries for a finished Session whose Log didn't land:
  - `DataProvider` records it once the LocalStore is ready on launch.
  - The session screen records it before a new Session replaces it in MMKV.
  - Opening the same Program/Session index shows its recap and retries.
  - The screen shows an error toast when a write fails.
- **Session id:** `buildInitialState` mints `workoutId` with `uuid.v4()` when the
  Session starts. It is persisted in MMKV and is the Log id. **Finding:** this is the
  one id minted outside a Repository, on purpose. It has to exist before the Log does.
  The dead `WORKOUT_SESSION_ID` / `sessionId` path is deleted.
- Each Set keeps its own completion time. `CONFIRM_SET` now carries `completedAt`. An
  edit keeps the original time, and a re-confirm after un-logging re-stamps it. A Set
  confirmed before this build falls back to the Session's completion time.
- Timed holds are recorded with the seconds actually held
  (`confirmedDurationSeconds`).
- Deleted: `lib/utils/sessionBuilder.ts`, `AccumulatedSet` (and `types/session.ts`,
  whose only other export was unused), `recordWorkout`, the `WorkoutLog*` and
  `NewPREntry` API types, DataContext's `lastNewPRs` / `SET_LAST_NEW_PRS` /
  `lastCompletedSlug` and the fabricated PR ids, and the unused `WORKOUT_SYNC_QUEUE`
  key. `DataContext.completeSession` now takes the finished `WorkoutState`.

**Schema (for 05 and 08):**

```
logs(id TEXT PK,                -- the Session's id
     program_id TEXT, program_name TEXT,   -- snapshot, no FK
     started_at TEXT, completed_at TEXT)   -- ISO datetimes
  INDEX logs_completed_at (completed_at)
log_sets(log_id → logs, position INT,      -- order within the Session
         exercise_id TEXT, exercise_name TEXT,  -- snapshot, no FK
         weight REAL NULL, reps INT NULL,       -- rep Set (weight 0 = bodyweight, kg)
         duration_seconds INT NULL,             -- hold Set
         completed_at TEXT,
         PRIMARY KEY (log_id, position),
         CHECK exactly one of (weight+reps) or duration_seconds)
  INDEX log_sets_exercise (exercise_id, completed_at)
```

Domain type `Log` / `LogSet` is in `types/log.ts`. A `LogSet` is
`{ exerciseId, exerciseName, completedAt } & ({ weight, reps } | { durationSeconds })`.
There is no FK to `programs` or `exercises`, so deleting either is neither blocked by
Logs nor cascades into them (tested). A Backup restore must insert `logs` before
`log_sets`. Elapsed time is `completed_at - started_at`, because the Session has no
pause. The session index is not stored.

For 05: `logs.list({ from, to })` returns Logs newest first, with `from` inclusive and
`to` exclusive (ISO strings). Read it with `useLiveQuery`; `append` notifies only when a
Log is new. Progression and PRs by Exercise can query `log_sets` by `exercise_id`
through the index. That would need a new Repository read, or TS over `list()`, as
decided in 05.

Deferred or worth knowing:

- **Workout history (criterion left open).** The app has no screen listing past
  Sessions. Its only "history" is the server stats in `hooks/data/*`: `recentActivity`
  in Home's prioritisation, the heatmap, weekly stats and PRs. Moving those is ticket
  05, so nothing reads Logs in the UI yet.
- Server stats, the recap's PR flags (`usePRs`) and prefill (`usePrefill`) no longer
  receive new Sessions, so they go stale until 05. Completion no longer bumps
  `progressVersion`, since nothing on the server changes.
- If the Log write fails, and then also fails for the earlier Session when a new one
  starts, that earlier Session is lost. That takes two failed SQLite writes in a row.
- Old generated docs (`docs/architecture.md`, `breaking-changes.md`,
  `data-models.md`) still mention `recordWorkout`. Left for 09.

**Workout history criterion met by ticket 05** (`b4559d7`). The app's history is its
stats and Home's recent activity: the heatmap, weekly summary, PRs, Progression,
per-Program progress, and the recent Sessions behind Home's prioritisation. All of it
now reads Logs through the Progress Repository, with no network and no sign-in. The
"go stale until 05" note above no longer applies.

