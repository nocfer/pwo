# 06: Native chrome — tab bar, headers, glass, and where the workout bar goes

Type: task
Status: open
Blocked by: 01

## Question

Replace the JS-drawn navigation chrome with the platform's, now that SDK 58 makes
it stable.

- **Native tabs** (`expo-router/native-tabs`): real `UITabBarController` /
  Material `NavigationBar`, iOS 26 glass for free, `sf` / `md` icons. Delete the
  `BottomTabBar` host in `app/(tabs)/_layout.tsx`, the hard-coded
  `TAB_BAR_HEIGHT` (84 / 60 + `insets.bottom`), and the platform branches with
  it — the audit's systemic defect (`.scratch/ui-audit/report.md` §A1: labels
  under the nav bar, 81% of the tab touch area stolen) disappears rather than
  being patched.
- **Headers**: native stack titles where a screen has a title; stop hand-drawing
  header text. `Stack.Toolbar` for the screen-level actions that currently float.
- **Glass**: `expo-glass-effect` on chrome only (tab bar via native tabs, header
  bars, toolbars). Guard with `isLiquidGlassAvailable()` **and**
  `isGlassEffectAPIAvailable()`, honour Reduce Transparency, never animate
  `opacity` on glass, and fall back to solid `theme` tokens on Android, older iOS
  and web.
- **The active-workout mini-bar**: it can no longer dock above the tab bar. It
  becomes in-content (a strip at the top of each tab screen) and must not
  duplicate the Live Activity line-for-line. Decide its exact form here; it is
  small enough not to deserve its own ticket, and 05 needs it settled.
- **Dynamic Type**: chrome must survive 1.3× without clipping. Native headers do
  this by default; anything still hand-drawn must cap with
  `maxFontSizeMultiplier`.

Acceptance: native tab bar on both platforms; correct safe areas in 3-button and
gesture navigation; glass on iOS 26 only; web export still builds and looks
deliberate; no screen regresses the audit's A1–A5 findings.

## Answer

<!-- which chrome is native, where glass is used, the mini-bar's final form, and
     the device evidence -->
