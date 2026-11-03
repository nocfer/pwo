# Aggregates are computed on the device, and only there

Status: accepted, amended by ADR-0005. With no Backend, there is no server answer to stay consistent with.

PRs, weekly volume, consistency, overall progress and per-exercise progression were
computed by the server and delivered as finished numbers to the client. Because the
device is now the system of record (ADR-0001), it must be able to produce these from
local Logs without a network. We compute them exclusively on the device and retire the
`/api/v1/stats/*` GET endpoints; the Backend keeps rows but no longer interprets them.

## Considered Options

Computing them in both places — device for immediacy, server as canonical — was rejected
deliberately. Two implementations of "what counts as a PR" drift, and the resulting bugs
appear only after a sync, which is the worst possible place to debug them.

## Consequences

- The full Log history lives on the device. For this domain that is small (a heavy user is
  on the order of tens of thousands of set rows), which is why SQLite rather than a
  key-value store (ADR-0004).
- Any future non-mobile client must either reuse this logic or reimplement it. Sharing it
  is the intended path.
- Under ADR-0005 the `/api/v1/stats/*` endpoints and the Backend's rows are gone
  entirely. The device's definition of each aggregate is the only one, with no server
  parity to check.
- Changing an aggregate rule is now a client release, not a server deploy — older app
  versions keep computing the old rule until updated.
