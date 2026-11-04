# 12: Rename Session to Workout in code

**What to build:** The glossary now calls one execution of a Program a **Workout** (see
`CONTEXT.md`). "Session" is on its _Avoid_ list. The UI already says "workout", but the
code still says Session: the session screen route, the completion module and its
pending-record path, the `sessionId`, the progress fields counting finished Workouts, and
comments and tests. After this ticket, the code and the glossary use the same word. The
in-flight state is already named `WorkoutState`, so that part already matches.

This also removes a Workout Day leftover. The session route takes an `[index]`, and the
in-flight state carries a `sessionIndex` that the screen shows as "Session N". That
index chose a Workout Day within a Program. Programs are now flat, so it means nothing.
Drop it from the route, the state and the subtitle.

The in-flight Workout is persisted in MMKV and validated on read. A Workout that was in
flight under the previous build must still resume, or this ticket must explicitly decide
to let it go. Don't drop one by accident.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] No identifier, route, comment or test in app code uses "session" for a Workout.
      (Unrelated uses, like a browser session, are fine.)
- [ ] The route to run a Workout no longer carries a Workout Day index, and no screen
      shows "Session N".
- [ ] A Workout in flight under the previous build resumes after upgrading, or the
      decision to drop it is recorded in this ticket.
- [ ] tsc, the test suite and lint pass. Behaviour is unchanged apart from the subtitle.
