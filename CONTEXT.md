# PWO

A strength-training app for planning workouts, executing them set by set, and tracking
progress over time. Local-only: the device holds all data, and there is no server and no
account.

## Language

### Planning

**Program**:
A reusable training plan: an ordered list of Blocks.
_Avoid_: Workout, routine, plan, template

**Block**:
One exercise's prescription within a Program — which exercise, how many sets, and
their targets.
_Avoid_: Item, entry, slot

**Exercise**:
A named movement that can be prescribed and performed. Authored by the user or supplied
by a trainer. There are no built-in Exercises.
_Avoid_: Movement, lift

### Execution

**Session**:
A single execution of a Program, from the first set to completion or abandonment.
While in flight it lives in MMKV, not the LocalStore. Completing it writes a Log.
_Avoid_: Active workout, execution, run

**Set**:
One performed effort within a Session — either reps against a weight, or a timed hold.
_Avoid_: Rep block, effort

**Log**:
The immutable record of a completed Session, kept in the LocalStore. Never edited and
never deleted.
_Avoid_: History entry, record, completed workout

### Progress

**PR**:
The best performance recorded for an Exercise, derived from Logs.
_Avoid_: Personal best, record, max

**Volume**:
Total work performed over a period, derived from Logs.
_Avoid_: Tonnage, load

**Consistency**:
How reliably Sessions were completed over a period, derived from Logs.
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
device and web, in-memory SQLite in tests. Only Repositories sit above it.
_Avoid_: Adapter, connection, DB client

**Repository**:
The contract features use to reach data. Features know Repositories and never know how or
where data is stored.
_Avoid_: Store, service, DAO, data layer

**Backup**:
A user-exported file holding all of a LocalStore's Exercises, Programs and Logs, which can
be restored into the same or another device. The only way data leaves a device.
_Avoid_: Sync, export (for the whole store), snapshot

**Display name**:
The name the app greets the user by, kept in the LocalStore and editable from the profile.
It identifies nobody: there are no accounts. It is not part of a Backup.
_Avoid_: Username, account name

### Retired

**Backend**, **SyncEngine**, **Tombstone**, **Account**, **Challenge**, **Workout Day**:
concepts from earlier designs that no longer exist (see `docs/adr/0005`). Don't reintroduce
them by name.
