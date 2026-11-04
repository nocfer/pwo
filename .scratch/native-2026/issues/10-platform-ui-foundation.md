# 10: Stand up `@expo/ui` without committing to it

Type: task
Status: open
Blocked by: 01

## Question

The smallest step that proves the boundary from ticket 03 is real before any
screen depends on it.

- Install `@expo/ui` at the SDK 58 version.
- Build `components/ui/host.tsx`: a preset `Host` carrying `colorScheme="dark"`
  and the lime `seedColor`, so no call site repeats those and the Android tonal
  drift is visible in one place instead of twenty.
- Render one `<Host><Switch/></Host>` on a dead screen and verify it on iOS, on
  Android, and in `expo export -p web` (the universal components are
  react-native-web there — a JS sheet, no native feel; confirm that is acceptable).
- Record, in this ticket, the measured deltas: switch size, whether the lime
  survives on each platform, and whether `matchContents` behaves as documented.

If the lime cannot survive behind a `Host` on either platform, say so here — that
finding outranks the rest of the platform-control work and would send ticket 11
back to the map.

## Answer

<!-- versions installed, the host preset's final shape, per-platform evidence,
     and whether the plan still stands -->
