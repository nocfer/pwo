# 07: Icons move from Ionicons to platform symbols

Type: task
Status: open
Blocked by: 01

## Question

There are **163 `Ionicons` references** across `app/` and `components/` — every
icon in the app — and SDK 56 deprecates `@expo/vector-icons`. `expo-symbols` is
already a dependency and unused, and from SDK 55 it accepts platform-specific
names (`{ ios, android, web }`) so a single component can render SF Symbols on
iOS and Material Symbols elsewhere.

Do the migration:

- Build one `<Icon>` wrapper that takes `{ ios, android, web }` (or `name` +
  `fallback`), so call sites stop reaching into a vendor package. Tint and size
  come from `theme`, never literals.
- Map all 163 call sites. Author the Material names — they are not derived from
  Ionicons names and Android filled weights are still incomplete, so check each
  one on device.
- Decide the web story explicitly (Material Symbols or a glyph fallback) and
  confirm the web export still builds.
- Delete `@expo/vector-icons` once nothing references it, or leave one documented
  exception if a symbol has no equivalent.

Acceptance: no `Ionicons` import remains; icons render at the right optical size
on iOS and Android; the session, tabs and editors look right on both.

## Answer

<!-- the wrapper's API, the mapping table location, exceptions, and what Android
     could not match -->
