# 04: The segmented control stops overflowing in Profile and the Program editor

**What to build:** Two rows that place the shared segmented control beside a text
label lose that label and let the control run past its container. In Profile the
`Units` label disappears entirely and the `lb` / `kg` control spills out of the
card and off the right edge of the screen, cutting the selected pill's corner. In
the Program editor's per-exercise section the `Type` label is overlapped and the
`Reps` / `Timed` control again extends past the card. Both rows should show their
label and keep the control inside the card, with the control still sized to its
content rather than filling the row.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] Profile shows the `Units` label and the `lb` / `kg` control entirely inside its card, both rounded corners intact
- [ ] The Program editor's `Type` row shows the full label and the `Reps` / `Timed` control entirely inside its card
- [ ] The control still reads as a compact segmented control, not a full-width one, and tapping either side still switches the value
- [ ] The `Add exercises` picker's footer (same screen family) clears the system navigation bar, so its confirm button is fully visible
