# 05: Progress computed from local Logs

**What to build:** PRs, Volume, Consistency, Progression and per-Program progress are
computed on the device from local Logs, and the app stops asking a server for them (see
`docs/adr/0002`). Picture finishing a workout in a basement gym with no signal: the new
PR shows on the recap, weekly Volume updates, and the charts redraw.

The same applies to the two other things a Session reads from history:
- set prefill, meaning "what did I lift last time", used when a Session starts
- the PRs shown on the workout recap

All of these sit behind one Progress module that answers every aggregate from Logs.
Today ten hooks each fetch, retry and handle errors on their own, and several fetch the
same endpoint. Afterwards the hooks are thin subscribers that recompute when Logs change.

There is no server to match, so the device's definition of each aggregate is the only
one. Where today's numbers were estimates, decide the definition and write it down. For
example, per-Program session counts are currently guessed from recent activity.

**Blocked by:** 04.

**Status:** ready-for-agent

- [ ] PR, Volume, Consistency, Progression, per-Program progress, set prefill and recap
      PRs are all derived from local Logs, with no network on any read path.
- [ ] Completing a Session immediately updates every affected stat and chart, with no
      manual refresh.
- [ ] Aggregate definitions are written down where they were previously estimated or
      server-defined, including how timed holds count toward Volume and PRs.
- [ ] Aggregates are tested by seeding Logs on the in-memory driver and asserting results,
      with no rendering.
- [ ] Aggregates stay correct over a heavy user's worth of Logs, and the progress screens
      stay responsive on a mid-range device.
- [ ] No component knows about API error kinds. Progress cards show empty and error
      states based on the local result.
