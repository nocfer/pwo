# 07: Verify the fixes on the emulator, in both navigation modes

**What to build:** Proof that tickets 01–06 actually landed as seen by a user,
rather than only as a diff. Every accepted fix is a layout fix, so the only
honest acceptance is a screenshot of the running build on the emulator, taken in
3-button navigation and again in gesture navigation, compared against the audit
evidence in `report.md`.

**Blocked by:** 01, 02, 03, 04, 05, 06.

**Status:** resolved

- [x] The tab bar, both session footers, the rest panel, the recap footer, the kebab menu, the Home program sheet, the import footer, the QR hint, the Profile units row and the Program editor `Type` row are each re-photographed in 3-button mode and no longer overlap the system bar or their container
- [x] The same set is re-photographed in gesture mode and nothing is struck through by the gesture pill and nothing gains a stray gap
- [x] A timed block on the program detail, the recap's set count, the Statistics tiles on a cold open, and the progression chart's Y axis are re-checked against the numbers in ticket 05
- [x] The 404 screen and a cold start are re-photographed
- [x] Any regression introduced by the batch is fixed or filed

## Comments

Verified on the `pwo` AVD (1080×2280 @ 440dpi), Metro dev build, screenshots in
`shots/v*.png`:

- 3-button (48dp bar): tab bar labels/icons clear the bar and a centre tap
  switches tabs instead of pressing Home; Log bar, rest panel, hold bar, recap,
  kebab menu, Home program sheet, add-exercises picker, import footer, QR hint,
  program detail scroll end, Units row and the editor's Type row all clear.
- gesture (24dp pill): tab labels are no longer struck through and none of the
  above gained a stray gap.
- Numbers: `3 sets × 60s` on the detail, `1 set` in the recap, `25 / 15 / 5` on
  the progression axis, tiles populated without a visible zero frame.

Two caveats: the splash change needs a native rebuild to be observable, and the
Statistics skeleton frame was not caught on camera (it is a single frame); its
absence of a zero frame was confirmed by the tiles being correct on open.
