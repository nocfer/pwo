# 04: The user always knows which screen, exercise and set they are on

**What to build:**

- **Session header:** the subtitle reads "Session N · Exercise X of N" at 14 px semibold, secondary colour (not tertiary). Overall progress bar 6 px with a visible track (`#2A2E39`); per-exercise track 4 px.
- **Screen headers:** every pushed screen shows its title; nested Library screens show a 12 px tertiary breadcrumb above it (e.g. "Library › Programs").
- **Tab bar:** the active tab gets a lime-tinted pill behind icon + label and a bold label; inactive labels use secondary colour.

**Blocked by:** 01, 03

**Status:** ready-for-agent

- [ ] Scrolled to the bottom of a long session, the current exercise and "X of N" are still identifiable without scrolling back
- [ ] Active tab is identifiable in a greyscale screenshot
- [ ] Mini bar above the tab bar still sits flush (see ui-audit/01)
