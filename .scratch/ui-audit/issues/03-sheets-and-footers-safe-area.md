# 03: Sheets and screen footers clear the system navigation bar

**What to build:** Four surfaces are drawn to the bottom edge without accounting
for the system navigation bar: the program kebab menu (`Edit` / `Delete`, where
`Delete` is bisected by the bar), the Home `Choose Program` sheet (its last
program is clipped), the import preview's `Cancel` / `Add to library` footer, and
the QR scanner's hint line. Each should clear the system bar on both navigation
modes, and should not gain a pointless gap in gesture mode.

**Blocked by:** None (can start immediately).

**Status:** ready-for-agent

- [ ] The program kebab menu shows `Edit` and `Delete` fully, above the system bar, and both are tappable
- [ ] The Home `Choose Program` sheet's last program row and its description are fully visible
- [ ] The import preview's `Cancel` and `Add to library` are fully visible and tappable
- [ ] The QR scanner's hint line is fully visible
- [ ] Gesture mode does not introduce a gap where the system reserves less space
