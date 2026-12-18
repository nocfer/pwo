# 09: Verify the whole thing on device

Type: task
Status: open
Blocked by: 06, 07, 08, 11, 12, 13

## Question

Prove the effort landed, against devices rather than reasoning. Re-run the
`ui-sweep` method in `.scratch/ui-audit/` on the rebuilt app and close every
finding it can close.

The matrix:

- **iOS 26 simulator** (glass available) and **Android 15 emulator** (3-button
  *and* gesture navigation).
- Screens: tabs, session (idle / resting / timed hold / complete), program detail,
  editors, import preview, scanner, and the workout bar in-content.
- Dynamic Type at 1.3× on both platforms: nothing clipped, nothing overlapping.
- Contrast: re-check the token pairs on the real devices — text levels on each
  surface, lime on tint, the current-set border.
- Motion: Reduce Motion on — animations snap; Reduce Transparency on — glass
  falls back cleanly. **Native chrome and `@expo/ui` sheets ignore
  `useReducedMotion()`**, so this audit is not only about our own animations.
- **Animations touched by ticket 15**, which rewrote every ref-during-render
  site: the `SetRow` log pop, `SwipeableListItem` bounce, `usePressScale`,
  the screen icon animation, the confetti celebration and the chart bars. They
  pass tests and lint; nobody has watched them run.
- Theming: every `Host` renders dark and carries the lime seed; nothing returns
  to the iOS default light scheme.
- Web: `npm run predeploy` builds, and glass/blur surfaces degrade to solid
  tokens rather than disappearing.
- Live Activity on iOS and the ongoing notification on Android still start, tick
  and clear after the SDK migration.

Deliverable: refreshed `report.md` + screenshots under the effort directory, the
remaining defects filed as tickets, and an explicit list of what is *not* fixed.

## Answer

<!-- device/build versions, the findings closed, the findings reopened -->
