# Local-only

Make PWO a local-only app. The LocalStore on the device is the only store. There is no
Backend, no sync and no account. Everything the app does, from authoring a Program to
running a Session to showing a PR, works with no network and no sign-in.

The vocabulary is in `CONTEXT.md` and the decisions are in `docs/adr/`. ADR-0005 is the
one that matters most here: it replaces the earlier local-first plan, in which a Backend
stayed on as an optional replica (ADR-0001, ADR-0003). Read those first. The tickets
assume their vocabulary and don't re-argue them.

This replaces the earlier `local-first-data-layer` effort. Its ticket 01 (driver seam,
migrations, composition root) is done and carries over unchanged. Its sync, Tombstone,
hybrid-logical-clock and detachable-Backend tickets were dropped.

## Decisions

- **No Backend.** Nothing in the app talks to a server, and `lib/api.ts` is deleted.
- **No accounts.** Firebase, the sign-in and sign-up screens and guest login are removed.
  The app opens straight into the tabs.
- **Fresh start.** Nothing is migrated from the Backend. Existing users start with an
  empty LocalStore.
- **No built-in Exercises.** Users create every Exercise themselves, and the `builtin`
  source goes away.
- **Backup is a file.** Losing a device must not mean losing history, so the user can
  export all their data to one file and restore from it.

## Tickets

| #                                                    | Ticket                               | Blocked by          |
| ---------------------------------------------------- | ------------------------------------ | ------------------- |
| [01](./issues/01-driver-seam-and-composition-root.md) | Driver seam, migrations, composition root (done) | None |
| [02](./issues/02-exercises-on-device.md)             | Exercises live on the device         | None                |
| [03](./issues/03-programs-on-device.md)              | Programs live on the device          | 02                  |
| [04](./issues/04-completing-a-session-writes-a-log.md) | Completing a Session writes a Log  | 02                  |
| [05](./issues/05-progress-from-local-logs.md)        | Progress computed from local Logs    | 04                  |
| [06](./issues/06-web-driver.md)                      | Web driver                           | 02                  |
| [07](./issues/07-no-accounts.md)                     | No accounts                          | 03, 04, 05          |
| [08](./issues/08-backup-to-file.md)                  | Backup to a file and restore         | 03, 04              |
| [09](./issues/09-contract-delete-the-backend-path.md) | Contract: delete the Backend path   | 03, 04, 05, 06, 07  |

## Shape of the work

Ticket 02 is the tracer bullet. It moves the smallest entity onto the LocalStore and
settles the mechanisms the rest reuse: how a Repository is shaped, how screens learn
that data changed (replacing today's version counters), and how ids are minted.
Tickets 03 and 04 should not need new mechanisms. If they do, ticket 02 was incomplete.

The move is expand–contract, so the app stays shippable after every ticket. Entities
move to the LocalStore one at a time while the old API path keeps serving the rest.
Ticket 09 deletes that path once nothing calls it.

The `useDataContext` / `useDataActions` surface should stay stable while entities move,
so that screens don't change. The exception is fields that only existed for the
network: pagination, pending/sync status, and API error kinds. Those are removed in 09.

## Open at time of writing

- Whether aggregates are SQL over the LocalStore or TypeScript over queried rows. Settle
  it in ticket 05, where the trade-off is concrete.
- Retention of Log history on the device. We expect no pruning to be needed at
  realistic volumes. Ticket 05's performance criterion tests that assumption.
