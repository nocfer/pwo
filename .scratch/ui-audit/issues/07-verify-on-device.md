# 07: Verify the fixes on the emulator, in both navigation modes

**What to build:** Proof that tickets 01–06 actually landed as seen by a user,
rather than only as a diff. Every accepted fix is a layout fix, so the only
honest acceptance is a screenshot of the running build on the emulator, taken in
3-button navigation and again in gesture navigation, compared against the audit
evidence in `report.md`.

**Blocked by:** 01, 02, 03, 04, 05, 06.

**Status:** ready-for-agent

- [ ] The tab bar, both session footers, the rest panel, the recap footer, the kebab menu, the Home program sheet, the import footer, the QR hint, the Profile units row and the Program editor `Type` row are each re-photographed in 3-button mode and no longer overlap the system bar or their container
- [ ] The same set is re-photographed in gesture mode and nothing is struck through by the gesture pill and nothing gains a stray gap
- [ ] A timed block on the program detail, the recap's set count, the Statistics tiles on a cold open, and the progression chart's Y axis are re-checked against the numbers in ticket 05
- [ ] The 404 screen and a cold start are re-photographed
- [ ] Any regression introduced by the batch is fixed or filed
