# 04: Completing a Session writes a Log

**What to build:** Finishing or ending a Session appends an immutable Log to the
LocalStore in one transaction. Only then is the in-flight Session state cleared from
MMKV. A finished workout is durable the instant it finishes, with no network involved.

This fixes a live data-loss bug. Today the in-flight state is wiped as soon as the
Session completes, before the save to the server resolves. If the save fails, the user
sees a toast and the workout is gone.

Timed holds are recorded as Sets with their duration. Today they are skipped. Workout
history reads from the LocalStore.

Logs are append-only: nothing edits or deletes one. Completion should have one owner,
which turns a finished Session's state into a Log and writes it. That logic lives in a
screen effect today.

**Blocked by:** 02.

**Status:** ready-for-agent

- [ ] Completing or ending a Session writes a Log to the LocalStore before the in-flight
      Session state is cleared. A force-quit right after completion loses nothing.
- [ ] If writing the Log fails, the in-flight Session is kept so it can be retried. It is
      not discarded.
- [ ] Both rep Sets and timed-hold Sets are recorded, with weight, reps or held duration,
      and each Set keeps its own completion time.
- [ ] A Session with no completed Sets writes no Log.
- [ ] Workout history reads from the LocalStore and needs no network or sign-in.
- [ ] Nothing in the app edits or deletes a Log.
- [ ] Session completion is tested as finished Session state in, Log out, on the
      in-memory driver, without rendering the session screen.
