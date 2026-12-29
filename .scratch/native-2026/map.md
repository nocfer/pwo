# Native 2026 — map

Status: superseded by docs/adr/0007 (2026-12-29): the app is being rebuilt in Kotlin under `native/`

## Destination

PWO rebuilt in place: a native-first 2026 visual language — system type, native
chrome, Liquid Glass where it earns its place — applied across the app, starting
with the active-workout screen rebuilt around Hevy-style density. Reached when
the session screen, the app chrome and the remaining surfaces are built and
verified on device, on Expo SDK 58.

## Notes

- **Execution is in scope here.** This map overrides wayfinder's plan-only
  default: tickets may change code, and the effort ends with working screens,
  not a spec. The app is unpublished, so breaking changes are allowed and no
  compatibility shims are written for imaginary users.
- Read `research/expo-native-styling.md` before touching dependencies or chrome;
  read `research/hevy-live-workout.md` before designing the session screen.
- **"Heavy" means Hevy.** No app named Heavy exists; the reference was resolved to
  Hevy v3.2.4 on 2026-11-04. Do not search for "Heavy" again.
- Tokens: `theme/theme.ts` stays the single source of truth. The readability pass
  in `.scratch/readability-v2/` is the **floor**, not a rival — adopt it, don't
  re-derive it.
- Skills per ticket type: `prototype` for 04, `grilling` for 05, `domain-modeling`
  before renaming anything in `CONTEXT.md`, `ui-sweep` for 08.
- Verify every visual change on device (iOS 26 simulator + Android emulator), not
  from JS-only reasoning. The 2026-11-04 audit in `.scratch/ui-audit/` documents
  how the app breaks at the bottom edge; do not reintroduce those bugs.
- Shell of the old world: the mini active-workout bar currently docks above a
  JS-drawn tab bar. Native tabs are opaque, so that dock is gone; the bar becomes
  in-content, and the backgrounded case is carried by the Live Activity (iOS) and
  ongoing notification (Android), which already exist.

## Decisions so far

- [Stand up `@expo/ui` without committing to it](issues/10-platform-ui-foundation.md): `@expo/ui` 58.0.29 installed behind a single `NativeHost` preset (dark scheme + lime seed) in `components/ui/host.tsx`; a probe route renders a native `Switch` on all three platforms. `Switch` takes no colour prop, so lime reaches it only through the Android seed.
- [Take Expo from SDK 55 to 58](issues/01-sdk-55-to-58.md): on 58 / RN 0.88. Three hop-specific surprises — expo-modules-core's `uuid` gone, expo-router dropping React Navigation, and `@bacons/apple-targets` 4 silently dropping the widget target. Android also needed build-tools 37 and react-native-mmkv 4.3.2 (duplicate `com.tencent.mmkv` namespace under AGP 9).
- [Which custom control should become a native one](issues/03-platform-control-inventory.md): the container goes native, the content stays custom — sheets, menus, alerts and pickers adopt `@expo/ui`; toggles, segmented controls, steppers, fields and rows stay hand-built because Android's seed theming cannot reproduce `#C6F24E` and `Host` is a sealed box.
- [Apply the readability token floor](issues/02-readability-token-floor.md): readability v2 is now the palette — `#0B0C10` / `#1C1F27` / `#2A2E39` surfaces, `#3A3F4C` / `#454B59` borders, three text levels, `borderSelected` + `selection.selectedBar`; `phases.*Bg` re-mixed as 10% tints over the new surface.
- [Adopt the React Compiler lint rules](issues/15-react-compiler-lint.md): 92 ref-during-render sites rewritten rather than silenced — Animated.Value instances moved to `useState`, latest-callback refs synced in effects, clocks derived, shared values mutated with `.set()`. Zero disables; `npm run lint` is clean again.
- [Prototype the session screen at Hevy density](issues/04-session-density-prototype.md): the screen is a dense 52px set table with per-row ✓ and no bottom Log bar; type sits on real platform steps (17 numerals, 20 name); the existing header stays; rest is a docked bottom bar. Restoring that header still truncates long program names — handed to ticket 08.
- [The progress test has a wall-clock budget](issues/16-flaky-progress-test.md): the 500 ms budget is gone. The progress reads are now asserted structurally — one statement per read, identical SQL and query count from 4 to 1,000 Sessions — so a busy machine cannot fail the suite.

## Not yet specified

<!-- in-scope fog, not sharp enough to ticket yet; graduates as the frontier moves -->

- **The other surfaces.** Home, Library, Statistics, Profile, Program detail, the
  program and exercise editors, import preview and the QR scanner each need
  either a rebuild or a restyle. Which is which, and in what order, graduates
  once ticket 04 establishes the pattern.
- **The type ramp at scale.** Ticket 04 fixes the session screen's proportions;
  the app-wide ramp (and whether Dynamic Type at 1.3× reflows the dense set table
  or caps) follows from it.
- **Android depth.** iOS gets glass; Material 3 Expressive has no JS token set.
  Where the parity line actually falls on Android is unresolved.
- **Statistics under new tokens.** The heatmap and charts are custom data-viz;
  what "native" means for them is not obvious.
- **Permission prompt.** The audit's unclaimed ticket on the notification prompt
  (`.scratch/ui-audit/issues/08`) may be absorbed by the rebuild or stay its own.

## Out of scope

- **A SwiftUI/UIKit rewrite of iOS screens.** Rejected in favour of native idioms
  inside RN; expo-router is kept.
- **Visual parity for glass and blur on web.** Web is a supported surface but
  degrades to solid tokens.
- **Replacing the lime-on-black identity or the brand palette.** Readability is
  improved; the identity is not renegotiated.
