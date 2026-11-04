# Research: platform controls

Gathered 2026-11-04

Expo SDK 58, `@expo/ui` ~58.0.27 (in Expo Go). It ships `@expo/ui/swift-ui`, `@expo/ui/jetpack-compose`, a **universal `@expo/ui`** layer (one API, JS on web), and `@expo/ui/community/*` drop-ins. We ship web, so only the universal layer is viable.

## Inventory

| Our control | Native replacement (import + component) | iOS | Android | What we gain | What we lose | Verdict |
|---|---|---|---|---|---|---|
| `Toggle` (46×28, lime) | `import { Host, Switch } from '@expo/ui'` | SwiftUI Switch | M3 Switch | System gesture, a11y, haptics | 46×28 → 51×31 / 52×32; label row; lime only via tint/seed | keep |
| `Checkbox` | `import { Host, Checkbox } from '@expo/ui'` | SwiftUI checkbox | M3 Checkbox | Native a11y state | 24px lime square, custom glyph, inline use | keep |
| `Segmented` (sliding lime pill) | `import SegmentedControl from '@expo/ui/community/segmented-control'` (SwiftUI `Picker` segmented; Compose `SegmentedButton`) | yes | yes | Native targets, no Reanimated measuring | `tintColor` **no-op on iOS**; no lime pill or slide; `string[]` only | keep |
| `Stepper` | none (nearest: `Slider`, `Picker` wheel) | — | — | — | — | keep |
| `TextField` (all variants) | `import { Host, TextInput, useNativeState } from '@expo/ui'` | SwiftUI TextField | Compose TextField | Keyboard/autofill fidelity | `useNativeState` (async) not `useState`; `textStyle` no-op on Android → no Space Grotesk; no lime focus border; inline geometry | keep |
| `SearchInput` | none universal (`SearchBar` is Compose-only) | gap | partial | — | — | keep |
| `Button` | `import { Host, Button } from '@expo/ui'` | SwiftUI Button | M3 Button | Native press/ripple | lime fill + dark label become seed tone; scale-press motion | keep |
| `ListRow` | `import { Host, List, ListItem, Row, Spacer } from '@expo/ui'` | List row | ListItem | Swipe actions, separators | 46px lime tile, radius 18, meta type | keep |
| `Sheet` (Modal) | `import { Host, BottomSheet } from '@expo/ui'` | native sheet | ModalBottomSheet | Drag-dismiss, snap points, back handling (fixes our Android press-cancel bug) | `radius.sheet` 26 unsettable; `containerColor` paints chrome only | **adopt** |
| `ConfirmationModal` | iOS `Alert` (swift-ui), Android `AlertDialog` (compose); no universal alert | yes | yes | System dialog semantics | Danger item chip, 48px icon, dark card | hybrid (text-only confirms) |
| Kebab sheet (`ProgramListItem`) | `Menu` / `DropdownMenu`, drop-in `@expo/ui/community/menu` | yes | yes | Anchored popover, native destructive styling | Sheet chrome, icon/label rows | **adopt** |
| Program/exercise picker sheets (`index.tsx`, `ProgramForm`) | `BottomSheet` + `RNHostView` + `FlatList` (search stays RN) | yes | yes | Gestures, nested scroll | 26px radius, slide animation | **adopt** |
| `InlineSetEditor` (floating card) | `BottomSheet`, but ours is a 24px card at `bottom: 96` | — | — | — | Position, radius, shadow, `SlideInDown` | keep |

## 1. Recommended boundary

Native owns **ephemeral chrome and system-conventional mechanics**: sheets, action menus, alerts, future date/time pickers. Custom keeps **brand and dense layout**: Ring, StatTile, Card/ListRow, Chip, Badge, Button, Segmented, Stepper, Toggle, Checkbox, inline fields, Toasts.

- **Theming ceiling.** iOS takes lime (`tint('#C6F24E')` or `Host seedColor` → SwiftUI tint). Android `seedColor` runs Material's `SchemeTonalSpot` — a *tonal* lime, not `#C6F24E`. Brand drifts per platform.
- **Host is a sealed box.** `Host` is an RN `View`; `matchContents` fixes size at mount, per-axis only. Native content can't flex inside an RN row; RN children inside a Host flip back to RN rendering.
- **Typography.** Space Grotesk / DM Sans don't cross the boundary.

Rule: content inside a card or row stays custom; the container goes native.

## 2. Migration order (shippable each step)

1. Install `@expo/ui`; render one `<Host><Switch/></Host>` behind a dead screen; verify iOS, Android, `expo export -p web`.
2. Swap `components/ui/Sheet.tsx` internals to universal `BottomSheet`, props unchanged — call sites compile untouched.
3. Kebab → native `Menu`/`DropdownMenu` behind a `KebabMenu` wrapper.
4. Program selector + exercise picker → `BottomSheet` + `RNHostView` + `FlatList`.
5. Native alerts for text-only confirms; delete flows keep `ConfirmationModal`.
6. Optional last: `TextInput` on one auth/profile screen.

## 3. Follow-up tickets

- **UI-1 — `@expo/ui` install + Host smoke test.** Throwaway screen, 3-platform CI export.
- **UI-2 — Sheet: native BottomSheet behind wrapper.** Zero call-site churn.
- **UI-3 — Kebab → native action menu.** `ProgramListItem` first.
- **UI-4 — Pickers on BottomSheet + RNHostView.** Keep RN search and chips.
- **UI-5 — Theming bridge (`components/ui/host.tsx`).** Preset `Host` (`dark`, `seedColor` lime).
- **UI-6 — a11y + reduced-motion audit.** Native motion ignores `useReducedMotion()`.
- **UI-7 — Native time picker for rest/hold duration.** Replaces mm:ss steppers.

## 4. Gotchas

- **Host layout.** `matchContents` is mount-only and per-axis; per-axis collapses to `alignSelf: flex-start` on web. Universal content inside an RN view needs a *new* `Host`.
- **Theming.** Set `colorScheme="dark"` or native controls render light. Android can't hit `#C6F24E` via `seedColor`; Compose `modifiers` are the only exact-colour path.
- **Android parity.** Switch is 52×32; segmented `tintColor` is Android-only; `BasicTextField` ignores `textStyle`; `{fraction}`/`{height}` snap points degrade to half/full.
- **Web.** Universal components are react-native-web implementations — no native feel, JS `BottomSheet`; re-verify static export after each adopt.
- **Sheets.** iOS nests a second sheet inside the first. Android 3-button nav paints a contrast scrim unless `expo-navigation-bar`'s `enforceContrast: false` is app-wide (config plugin → prebuild).
- **State.** `useNativeState` writes are async on native — not a `useState` drop-in.