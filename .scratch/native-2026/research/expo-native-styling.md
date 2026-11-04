# Research: Expo + native styling, November 2026

Gathered 2026-11-04. Feeds tickets 01, 03, 06.

## SDK landscape

| SDK | Released | RN | React | Xcode | iOS min |
| --- | --- | --- | --- | --- | --- |
| 58 (latest) | 2026-10-15 | 0.88 | 19.3 | 26.4+ | 16.4 |
| 57 | 2026-06-30 | 0.86 | 19.2.3 | 26.4+ | 16.4 |
| 56 | 2026-05-21 | 0.85 | 19.2.3 | 26.4+ | 16.4 |
| **55 (this app)** | 2026-02-25 | 0.83 | 19.2 | 26.2+ | 15.1 |

SDK 55 stays supported into early 2027 but is three releases behind. The upgrade
path is strictly incremental: 55 → 56 → 57 → 58.

### Breaking changes that hit this repo

- **56**: expo-router drops its React Navigation re-exports (use
  `expo-router/react-navigation`); `expo/fetch` becomes the default fetch;
  `@expo/vector-icons` is deprecated in favour of `@react-native-vector-icons/*`;
  Hermes v1 becomes the default — with a reanimated/worklets memory regression
  that is only fixed in `expo@57.0.17`, so **do not park on 56**.
- **58**: iOS moves to the UIScene life cycle (prebuild emits
  `SceneDelegate.swift` + `UIApplicationSceneManifest`, see
  <https://expo.fyi/ios-scene-lifecycle>) — this touches the Live Activity widget
  target and the App Group wiring; Android turns R8 on by default (keep rules
  needed); RN Strict TypeScript API becomes the default; expo-router defaults
  `web.output` to `"server"` with async routes; `File.write()` becomes async;
  `InteractionManager` and several `StatusBar` props are removed.

## Native styling primitives

**Liquid Glass** — `expo-glass-effect` (since SDK 54, iOS/tvOS only):
`GlassView` / `GlassContainer`, `glassEffectStyle` `'regular' | 'clear' | 'none'`,
`isInteractive`, `tintColor`, `colorScheme`. Needs iOS 26 + Xcode 26; falls back
to a plain `View` elsewhere. Guard with `isLiquidGlassAvailable()` **and**
`isGlassEffectAPIAvailable()`; never animate `opacity` on glass; honour Reduce
Transparency.
<https://docs.expo.dev/versions/latest/sdk/glass-effect/>

**Native tabs / chrome** — `expo-router/native-tabs` is stable in SDK 58
(`unstable-native-tabs` in 54–57): a real `UITabBarController` / Material
`NavigationBar`, iOS 26 glass bars for free, `role="search"` native search tab,
`sf` / `md` icons, `Stack.Header`, `Stack.Title large`, `Stack.Toolbar`.
Tradeoff: zero control over bar visuals and animation, so a custom view cannot be
docked above it. `react-native-screens` 4.26's Tabs API needs RN ≥ 0.84, i.e.
unreachable on 55.
<https://docs.expo.dev/router/advanced/native-tabs/>

**SF Symbols** — `expo-symbols@58.0.4`, stable since 58, with Android/web
Material Symbols since 55: `name` may be a string (iOS) or
`{ ios, android, web }`, plus `fallback`, `size`, `tintColor`, `weight`.
It can replace Ionicons, but Material names must be authored per icon, and
Android filled weights are still missing (PR open, Sep 2026).

**Sheets / menus / pickers** — `@expo/ui` stable since 56: iOS `Menu`,
`ContextMenu`, `Popover`, `ConfirmationDialog`, `BottomSheet`, `Picker`,
`DatePicker`, `Form` / `List` / `Section`, `SwipeActions`, `NavigationStack`,
`Toolbar`; Compose `ModalBottomSheet`, `DropdownMenu`, `DateRangePicker`,
`TopAppBar`, `NavigationBar`, `SegmentedButton`. `react-native-screens`
`formSheet` gives iOS multi-detents (Android ≤ 3).

**Haptics / text / materials** — `expo-haptics@58.0.7` (Android prefers
`performAndroidHapticsAsync`); Dynamic Type via `allowFontScaling`,
`maxFontSizeMultiplier`, iOS `dynamicTypeRamp`, `fontScale`; `expo-blur@58.0.5`
with Android support since 55 via `BlurTargetView`.

**Android Material 3** — via `@expo/ui/jetpack-compose`; dynamic colour
(`Color.android.dynamic.*`, Android 12+); edge-to-edge is mandatory and
predictive back is on by default at targetSdk 36. No JS Material 3 Expressive
token set exists. Realistic parity: system chrome, sheets, pickers, ripples,
dynamic colour — not pixel-identical expressive motion.

## Expo's own guidance

The official `expo-native-ui` skill: check `@expo/ui` first for any
sheet/picker/menu/toggle; follow HIG on iOS and M3 on Android, never cross-dress;
use native stack titles rather than custom header text; `expo-symbols` rather
than `@expo/vector-icons`. The split it draws: **native** = navigation chrome,
tab bar, headers, toolbars, sheets, menus, pickers, alerts, keyboards, system
materials and colours, haptics. **Custom-drawn** = in-screen content, cards,
data-viz, empty states, brand surfaces.

## Bottom line

Upgrade to SDK 58 (57 if shipping within ~4 weeks). Native tabs, toolbars, glass
headers and `@expo/ui` navigation are only stable there, and staying on 55
permanently caps native chrome. Risks: 58 is ~3 weeks old; three-hop migration
with a rebuild per hop; the scene-lifecycle change is behavioural, not cosmetic;
glass is an iOS-26-only branch that does nothing on Android or web.

Sources: <https://expo.dev/changelog/sdk-58> ·
<https://docs.expo.dev/router/migrate/sdk-57-to-58/> ·
<https://docs.expo.dev/versions/v58.0.0/sdk/ui/> ·
<https://docs.expo.dev/versions/latest/sdk/symbols> ·
<https://github.com/expo/skills/blob/main/plugins/expo/skills/expo-native-ui/SKILL.md>
