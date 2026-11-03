# 10: Show weekly Volume

**What to build:** Weekly Volume is already computed on the device (ticket 05,
`progress.week()`), but no screen shows it. Show this week's Volume, and how it compares
to last week, where the user looks at their week: the Progress tab's weekly summary,
and possibly Home.

The display is the open question: which screen, a number or a chart, and the comparison
window. Settle it with a design pass before building.

**Blocked by:** None (can start immediately; 05 is done).

**Status:** needs-triage

- [ ] This week's Volume is visible on at least one screen, in the user's weight unit.
- [ ] It updates as soon as a Session is completed, with no refresh.
- [ ] A week with no weighted Sets shows an empty state, not 0 presented as a result.
