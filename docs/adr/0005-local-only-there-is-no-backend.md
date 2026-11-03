# Local-only: there is no Backend

Status: accepted. Supersedes ADR-0003, and the Backend-replica part of ADR-0001.

ADR-0001 made the device the system of record but kept a Backend as an optional
per-user replica, and ADR-0003 designed the sync protocol to feed it. We are dropping
the Backend entirely. The LocalStore is the only store and nothing in the app talks to a
server. The app has no accounts either: once no data depends on an identity, Firebase
sign-in guards nothing, and keeping it would make a working first launch depend on the
network.

## Considered Options

The local-first plan with a detachable Backend (ADR-0001, ADR-0003) was the alternative.
It buys cross-device sync and a server-side copy. It also costs a hybrid-logical-clock
sync protocol, Tombstones, a push queue, account attach/merge, a sign-out guarded on a
drained queue, and a second repository (`pwo-be`) to run. That is a lot of machinery for
a single-user app that one person maintains. Most of its value (not losing data) can be
had more cheaply with a file backup.

## Consequences

- The device holds the only copy of a user's data, so losing the device loses the data.
  The mitigation is a user-driven export to a file and restore from it, not a server.
- There is no cross-device sync. Two devices are two independent LocalStores; a backup
  file is how data moves between them.
- Existing users start fresh. Nothing is migrated from the Backend.
- There are no built-in Exercises (that catalog lived only on the server). Users create
  their own, and Exercises and Programs no longer record a source.
- Ids are client-minted UUIDs, so restoring a backup into a non-empty LocalStore matches
  records by id: it adds what is missing, keeps whichever side of a record was updated
  last, and folds a backup Exercise into a local one with the same name.
- ADR-0002 (aggregates on the device) and ADR-0004 (SQLite everywhere behind a driver
  seam) still hold, and are now simpler: there is no server answer to stay consistent
  with.
- The `pwo-be` repository is no longer a dependency of the app.
