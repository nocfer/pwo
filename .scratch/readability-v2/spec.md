# Readability v2 — surfaces, text, selection, wayfinding

**Source of truth:** Claude Design project "Improving UI and UX features" → *Component Kit* (readability pass v2), *Session Prototype (Flow)*, *Workout Session Redesign*, *Active Workout Surface*.

## Problem

Users lose track of where they are and where items are. Measured on the current tokens:

- Panel `#14161B` on background `#0A0B0E` is ~1.04:1 and borders `#23262F` ~1.24:1 — cards don't separate from the page.
- Selected rows (`primaryTint #1B1E14`) are ~1.07:1 against normal rows; only the checkbox tells them apart.
- `faint #5B5E6B` / `muted #6B6E7A` text is 2.9–3.6:1 (below WCAG AA 4.5:1), at 9–11 px.
- Four grays (`5B5E6B`, `6B6E7A`, `8A8D99`, `9A9DAB`) do the job of two.

## Rules

1. **Three surfaces:** background → surface → raised, each with a border that does the separating (~1.6:1).
2. **Three text levels only:** primary `#F2F3F5`, secondary `#A3A6B4` (6.8:1 on surface), tertiary `#8A8D9A` (5.0:1 on surface — never on *raised*, use secondary there).
3. **Minimum text size 12 px** (11 px allowed only for ALL-CAPS badges).
4. **Selection / current item = lime 1.5 px border + 4 px lime left bar + lime tint fill.** Never tint alone.
5. **Wayfinding:** every screen has a visible title; the workout shows "Exercise X of N" and a visible progress track; the active tab is marked by a pill + bold label, not colour alone.

## Token mapping (`theme/theme.ts`)

| Token | Old | New |
|---|---|---|
| background, session.appBg | #0A0B0E | #0B0C10 |
| textInverse, primaryTextOn, session.onLime | #0A0B0E | #0B0C10 |
| surface, session.panel | #14161B | #1C1F27 |
| surfaceElevated, surfaceOverlay, session.elevated, skeleton | #1C1D24 / #1A1D24 | #2A2E39 |
| inset, session.collapsedPendingBg | #0E0F13 / #101116 | #0B0C10 |
| disabledBg, session.controlBg, session.badgeUpNextBg, session.chevronBg, session.trackBg, session.ringTrack, heatmap[0] | various | #2A2E39 |
| border, session.hairline, session.collapsedPendingBorder | #23262F / #1C1E25 | #3A3F4C |
| borderLight, session.pendingCheckBorder, session.editorBorder | #2A2B36 / #2A2D36 / #2C303B | #454B59 |
| borderActive, session.activeBorder | #2C3424 | #4A5626 |
| primaryTint, session.limeTintBg, phases.workingBg | #1B1E14 | #222814 |
| subtext, session.subtext, session.chevronIcon | #9A9DAB / #8A8D99 | #A3A6B4 |
| muted, faint, session.muted, session.faint, session.skippedText, session.skippedNum, session.completedNum | #6B6E7A / #5B5E6B / #4D505C | #8A8D9A |
| session.limeMutedText | #9AA86A | #C3CC8E |
| skeletonHighlight | #2A2B36 | #3A3F4C |

New token: `borderSelected: '#C6F24E'` (= primary) and `selectedBar: 4` (left bar width).

`faint` and `muted` become the same value — keep both names for now (no call-site churn), mark `faint` as deprecated in a comment.

`phases.*Bg` were pre-computed against the old surface (#14151A) — re-check them against #1C1F27 so they still read as tints and not as darker holes.

## Out of scope

Brand colours (lime, cyan, amber, green, danger) do not change. No layout changes beyond the selection/wayfinding items in the issues.
