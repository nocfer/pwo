# 02: The workout session's bottom controls clear the system navigation bar

**What to build:** Everything the user needs to drive a workout is docked to the
bottom of the session screen, and all of it is drawn underneath the system
navigation bar. In 3-button mode the `Log` button is cut in half and its set
summary is almost entirely hidden; the rest panel's `+15s` and `Skip rest` are
unreachable; the timed-hold bar has the same problem; and the recap's
`Share` / `Done` are sliced across their middle. Each of these should sit fully
above the system bar, with no double spacing when the system only reserves a thin
gesture strip.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Logging a set in 3-button mode: the `Log` button and the `SET n · exercise` / `weight × reps` summary are fully visible and tappable
- [ ] During rest, `+15s` and `Skip rest` are fully visible and tappable without scrolling
- [ ] A timed hold's footer action is fully visible and tappable
- [ ] At the end of the recap's scroll, `Share` and `Done` are fully visible
- [ ] In gesture mode none of the above gains a visible gap above the gesture pill
- [ ] The recap's headline reads `1 set` for a single set and `N sets` above one
