# PWO

A strength-training app for planning Programs, running them as Workouts set by set, and
tracking progress over time. Local-only: the device holds all data, and there is no server
and no account.

## Language

### Planning

**Program**:
A reusable training plan: an ordered list of Blocks, optionally preceded by a Warm-up.
_Avoid_: Routine, plan, template, workout (a Workout is one execution of a Program)

**Block**:
One exercise's prescription within a Program — which exercise, how many sets, their
targets, and the Rest after each set.
_Avoid_: Item, entry, slot

**Warm-up**:
A timed lead-in a Program may prescribe before its first Block.
_Avoid_: Prep, intro

**Rest**:
A prescribed pause: between the Sets of a Block, or between one Block and the next.
_Avoid_: Break, recovery

**Exercise**:
A named movement that can be prescribed and performed. Every Exercise
belongs to the user, who writes it or adds it from the Catalogue.
_Avoid_: Movement, lift

**Catalogue**:
The read-only collection of movements bundled with the app, with instructions. An entry
becomes an Exercise when the user adds it.
_Avoid_: Exercise database, library (the Library holds the user's own)

**Media**:
A photo or short video the user took of an Exercise, to remember how to perform it. An
Exercise has at most one. It stays on the device where it was taken and is not part of a
Backup (see `docs/adr/0006`).
_Avoid_: Attachment, demo, clip, reference

### Execution

**Workout**:
A single execution of a Program, from its first Set until the user finishes or ends it.
Ending early is finishing: either way, a Workout with at least one performed Set
yields a Log.
_Avoid_: Session, active workout, execution, run

**Set**:
One performed effort within a Workout — either reps against a weight, or a timed hold.
_Avoid_: Rep block, effort

**Log**:
The immutable record of a finished Workout, kept in the LocalStore. Never edited and
never deleted.
_Avoid_: History entry, record, completed workout

### Progress

**PR**:
The best Set ever logged for an Exercise in one kind of measure: heaviest weight,
estimated one-rep max, Set volume, most reps, or longest hold. An Exercise has one PR per
kind.
_Avoid_: Personal best, record, max

**Volume**:
Total work performed over a period, derived from Logs.
_Avoid_: Tonnage, load

**Consistency**:
How reliably Workouts were finished over a period, derived from Logs.
_Avoid_: Streak, adherence

**Progression**:
An Exercise's performance over time, derived from Logs.
_Avoid_: Trend, history, curve

### Data

**LocalStore**:
The on-device system of record, and the only store. Every read and every write in the
app goes here. There is no server behind it.
_Avoid_: Cache, local cache, offline store, database

**Driver**:
The narrow seam beneath the LocalStore that runs SQL against one engine: SQLite on
device and web, in-memory SQLite in tests. Only Repositories sit above it. React Native app
only: the Kotlin app reaches Room through one `Store` (see `docs/adr/0007`).
_Avoid_: Adapter, connection, DB client

**Repository**:
The contract features use to reach data. Features know Repositories and never know how or
where data is stored.
_Avoid_: Store, service, DAO, data layer

**Backup**:
A user-exported file holding all of a LocalStore's Exercises, Programs and Logs, which can
be restored into the same or another device. The only way data leaves a device
by the app's own doing; Android's system backup is separate (see `docs/adr/0007`).
_Avoid_: Sync, export (for the whole store), snapshot

**Display name**:
The name the app greets the user by, kept in the LocalStore and editable from the profile.
It identifies nobody: there are no accounts. It is not part of a Backup.
_Avoid_: Username, account name

### Retired

**Backend**, **SyncEngine**, **Tombstone**, **Account**, **Challenge**, **Workout Day**:
concepts from earlier designs that no longer exist (see `docs/adr/0005`). Don't reintroduce
them by name.
