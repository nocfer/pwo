# 03: Which custom control should become a native one

Type: research
Status: resolved
Blocked by: —

## Question

`components/ui/` holds 17 hand-built primitives and at least three screens
re-implement a bottom sheet by hand. `@expo/ui` is stable from SDK 56 and covers
a good part of that ground. Before any of it is rewritten, establish the facts:

For each primitive in `components/ui/index.ts` — Button, Chip, Badge, TextField,
Stepper, Segmented, Toggle, Checkbox, Card, ListRow, StatTile, Ring, Sheet, Toast,
UndoToast — plus the ad-hoc sheets and menus in `ProgramListItem`,
`app/(tabs)/index.tsx`, `ProgramForm` and `InlineSetEditor`, answer:

1. Does `@expo/ui` (SDK 58) have a direct replacement? Exact import path and
   component name.
2. What does the native version gain and lose (props, styling control, theming,
   platform parity, `Host` / `RNHostView` boundary constraints)?
3. Is it a *downgrade* for this app — i.e. would adopting it cost the lime
   identity or the custom content (Ring, StatTile, SetRow-like rows)?
4. What is the migration order that keeps the app shippable at each step?

Deliverable: a table plus a recommended boundary — "native for these, custom for
those" — and a list of follow-up tickets. Write it to
`../research/platform-controls.md`.

## Answer

Full inventory in `../research/platform-controls.md`.

**The boundary is container vs content: the container goes native, the content
stays custom.** Native owns ephemeral chrome and system-conventional mechanics —
bottom sheets, action menus, alerts, pickers. Custom keeps brand and dense layout
— Ring, StatTile, Card/ListRow, Chip, Badge, Button, Segmented, Stepper, Toggle,
Checkbox, text fields, Toasts, `InlineSetEditor`.

**Adopt**: universal `BottomSheet` behind the existing `Sheet` wrapper and behind
all three hand-rolled sheets (this also kills the Android press-cancel bug);
`Menu` / `DropdownMenu` for the kebab; native alerts for text-only confirms.

**Keep**: Toggle, Checkbox, Segmented, Stepper, TextField, SearchInput, Button,
ListRow. Adopting them would cost more than it buys:

- Android's `seedColor` runs Material's `SchemeTonalSpot`, so lime becomes a
  *tonal* lime, not `#C6F24E` — the brand would drift per platform.
- iOS `SegmentedControl`'s `tintColor` is documented as a no-op, and the sliding
  lime pill is unreproducible.
- `Host` is a sealed RN view: `matchContents` is mount-only and per-axis, native
  content cannot flex beside RN content, and custom fonts do not cross it.

**This narrows Q10(a).** The charting answer expected toggle/segmented/stepper to
go native too; the evidence says that would trade the lime identity and Space
Grotesk for system gesture feel on controls where it barely registers. Forced
native versions remain possible per-control, but the map does not plan them.

Follow-ups created: `10-platform-ui-foundation`, `11-native-sheet-and-menus`,
`12-native-pickers`, `13-native-time-picker`. The a11y / reduced-motion gap
(native motion ignores `useReducedMotion()`) folded into `09-verify-on-device`.
