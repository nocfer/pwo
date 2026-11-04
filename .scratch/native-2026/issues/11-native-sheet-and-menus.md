# 11: Native sheets and menus

Type: task
Status: open
Blocked by: 10

## Question

Swap the containers, leave the contents alone.

- `components/ui/Sheet.tsx`: replace the internals with the universal
  `BottomSheet`, props unchanged, so every call site compiles untouched. This is
  the one component that already gets insets right — do not lose that, and pick
  up the Android back/press-cancel fix the custom modal has been missing.
- The three hand-rolled sheets that never adopted it (`ProgramListItem`'s kebab,
  `app/(tabs)/index.tsx`'s program picker, `ProgramForm`'s exercise picker and
  footer): the audit's §A6–A9 findings are all "a sheet re-implemented by hand".
  Route them through the wrapper at minimum.
- The kebab becomes a native `Menu` / `DropdownMenu` behind a `KebabMenu`
  wrapper, with native destructive styling for Delete.
- Text-only confirms move to native alerts; anything with a custom body (the
  end-workout confirmation, delete-with-count) keeps `ConfirmationModal`.

Watch for: `radius.sheet` (26) is not settable on a native sheet; `containerColor`
paints chrome only; iOS nests a second sheet inside the first; Android 3-button
navigation paints a contrast scrim unless `enforceContrast: false` is set
app-wide through `expo-navigation-bar` (config plugin, so a prebuild).

## Answer

<!-- what went native, what stayed, which audit findings closed, and the visual
     deltas accepted (radius, chrome) -->
