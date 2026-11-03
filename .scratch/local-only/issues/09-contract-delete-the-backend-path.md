# 09: Contract: delete the Backend path

**What to build:** This is the contract half of the expand–contract move. Every entity
lives in the LocalStore by now, so the old network path is dead code. It still shapes how
people read the codebase, and still tempts the next change into using it. This ticket
removes it.

What goes:
- the API module and its configuration, and the OpenAPI document
- the offline write queue, with its replay, reconcile and temporary-id machinery
- the offline banner, the sync chip and the "pending" dots on list items
- network-status checks and API-availability gating
- the mappers that translated server shapes (the server called Programs "workouts")
- API error kinds in the UI
- the state that only existed to talk to a server: version counters, last-new-PR and
  last-completed slots, and the session id that nothing reads

Afterwards nothing in the app knows a server ever existed, and connectivity affects
nothing at all. This is a deletion, not a change: the app behaves the same before and
after.

**Blocked by:** 03, 04, 05, 06, 07.

**Status:** ready-for-agent

- [ ] No module in the app makes a network request for app data, and the API module no
      longer exists.
- [ ] No code branches on connectivity, API availability or sync state.
- [ ] Temporary ids and their reconciliation are gone. Every id is a client-minted UUID.
- [ ] The offline banner, sync chip and pending indicators are gone from every screen.
- [ ] No mapper or type describes a server shape.
- [ ] The full test suite passes and the app behaves identically to before this ticket.
