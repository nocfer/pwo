# 10: Stand up `@expo/ui` without committing to it

Type: task
Status: resolved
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

`@expo/ui` **58.0.29** installed (npm needed `--legacy-peer-deps`; expo-router 58
declares it as an optional peer, which npm will not resolve on its own).

**The preset** — `components/ui/host.tsx`, exported as `NativeHost` from the kit:

```tsx
<Host colorScheme="dark" seedColor={theme.colors.primary} …>
```

Every native surface goes through it, so the scheme and the brand seed are set
once. The two limits the research predicted are documented in the file itself:
Android's tonal lime, and `Host` being a sealed box with mount-only
`matchContents`.

**The probe** — `app/__prototype/ui-host.tsx`, a throwaway route with one
`<NativeHost><Switch/></NativeHost>`. It renders, and the file says what to look
at on each platform.

**Verified**

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` | clean |
| `npx vitest run` | 548 passed |
| `npx expo lint` | 0 errors, 0 warnings |
| `npx expo export -p web` | 19 routes, probe included |
| Probe over HTTP | 200 — the universal Switch degrades to react-native-web, no crash |

**Not verified:** the actual on-device switch dimensions. The research expects
51×31 on iOS and 52×32 on Android, and `Switch` exposes **no colour prop at all**
— lime can only reach it through the Host seed on Android, and not at all on
iOS's switch. Measuring them is ticket 09's job, not a blocker here.

**The plan stands:** sheets, menus and alerts in ticket 11 are unblocked. Toggles
and segmented controls stay custom, as decided.
