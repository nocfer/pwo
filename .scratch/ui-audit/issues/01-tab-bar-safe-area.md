# 01: The bottom tab bar clears the system navigation bar

**What to build:** On Android the app draws edge to edge, but the tab bar is a
fixed 60 dp tall and pads its bottom by one spacing step, so it is painted
underneath the system navigation bar. In 3-button mode the tab labels are
unreadable and most of each tab's touch target is stolen by the system buttons —
pressing the middle of a tab hits Home instead. In gesture mode the pill strikes
through the labels. The bar should sit fully above whatever the system reserves
at the bottom, on both navigation modes, and still look right on iOS.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] In 3-button navigation no tab icon or label overlaps the system bar, and each tab's whole visible area is tappable (tapping the centre of a tab switches to it, it does not leave the app)
- [ ] In gesture navigation neither label is struck through by the gesture pill
- [ ] The active-workout mini bar, which docks directly above the tab bar, still sits flush against it with no gap and no clipping
- [ ] iOS keeps its current 84 pt bar: the fix derives the extra height from the safe-area inset rather than adding a second constant
