# We own the sync protocol, ordered by hybrid logical clocks

Status: superseded by ADR-0005. There is no Backend, so there is no sync protocol. Kept for history.

Local-first (ADR-0001) needs a way to move changes between LocalStore and Backend. We
write that protocol ourselves rather than adopting a sync engine: `GET
/sync/changes?since=<cursor>` to pull and a batched `POST /sync/changes` to push, with
every record carrying a hybrid logical clock and a deleted flag. Conflicts resolve
whole-record, highest clock wins.

Wall-clock timestamps are not used for ordering. The device must decide who won before it
can talk to the server — that is what being local-first means — and phone clocks drift,
jump timezones, and are user-settable. A hybrid logical clock (a wall-clock reading plus a
counter, advanced whenever a higher clock is observed) gives a locally comparable order
for roughly forty lines of code.

## Considered Options

Turnkey sync engines (PowerSync, ElectricSQL and similar) do this work properly and ship
both native and web clients. They were rejected because they generally want Postgres as
the record store, which would reshape `pwo-be` from an API into a replicated database and
add both a service and a vendor to the critical path of a solo-maintained app.

Field-level merging and CRDTs were rejected as solving a problem this app does not have:
it is single-user, and its highest-volume data (Logs) is append-only and therefore
conflict-free by construction. Only Exercise, Program and profile records can conflict at
all.

## Consequences

- Deletes must leave tombstones. Without them a device that was detached during a deletion
  re-pushes the row and resurrects it.
- Concurrent edits to different fields of the same record lose the older side entirely.
  Accepted: two devices editing one exercise definition at once is rare, and the data lost
  is re-enterable.
- Ids are client-minted UUIDs, so `tempId()` and temp-id-to-server-id reconciliation are
  no longer needed.
- Sync is event-driven only — foreground, reconnect, debounced after writes, and manual
  refresh. No polling and no server push, so changes made on another device surface on
  next foreground rather than instantly.
