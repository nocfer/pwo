# The device is the system of record

Status: partly superseded by ADR-0005. The device is still the system of record, but there is no Backend replica, no sync and no sign-in. The Backend, account and sign-out parts below are history.

The app previously required the network for every read and treated the API as the source
of truth, so going offline left users with a working write queue but empty screens. We
have inverted this: the LocalStore on the device is authoritative, and the Backend is an
optional per-user replica the SyncEngine reconciles in the background. Reads and writes
never touch the network, so there is no online mode and no offline mode — only a sync
status.

## Considered Options

A server-authoritative read-through cache was the cheaper path and was recommended: it
would have preserved the existing server-side aggregates untouched. It was rejected
because it leaves offline as a second-class state — stale reads, frozen stats — which is
the opposite of what a gym app needs, gyms being where signal goes to die.

## Consequences

- Aggregates had to move onto the device (see ADR-0002) and the sync protocol had to be
  built (see ADR-0003).
- A Backend becomes detachable: the app is fully usable with no account. Attaching one
  merges local data into it; because ids are client-minted UUIDs the merge is a union
  rather than a reconciliation.
- Sign-out wipes the LocalStore, gated on a drained push queue so unsynced work cannot be
  destroyed.
- Guest sign-in still calls Firebase `signInAnonymously`, which needs connectivity — so a
  device-local owner id must exist before any Firebase uid does. This is unresolved and
  blocks a genuinely offline first launch.
