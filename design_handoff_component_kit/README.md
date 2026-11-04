# Handoff: Component Kit (global)

## Overview
A documented set of UI primitives built on **`theme/theme.ts`**, so the new "electric" system (lime/cyan on near-black + Space Grotesk) stays consistent and new screens are fast to assemble. This is the shared vocabulary the other redesign bundles (Session, Home, Statistics, Settings, Library) already draw on — formalize it as real components so the system never drifts.

Assumes the app-wide theme is in `theme/theme.ts`. Lime is a *light* color → dark content on lime fills (`primaryTextOn: '#0A0B0E'`).

### Files
- **`Component Kit.dc.html`** — a styleguide canvas: Foundations (color + type), Buttons/Chips/Badges, Controls, Cards/Rows/Tiles, Overlays.
- `support.js` — to open it in a browser.

## Fidelity
High-fidelity reference. Every value maps to a `theme` token (see below); don't hardcode hex in components.

---

## Components to build (`components/ui/`)
Each is a small, themed, accessible primitive. Props in parentheses.

- **Button** (`variant: primary | secondary | ghost | danger`, `size: sm | md | lg`, `disabled`, `loading`, `icon`, `fullWidth`, `onPress`). Primary = lime fill + dark text; Secondary = panel + border; Ghost = lime text; Danger = danger tint. Pressed = scale 0.98 / opacity; Disabled = `#1c1e25` + muted text. Min height 48 (md), hit target ≥ 44.
- **Chip** (`selected`, `tone: neutral | strength | cardio | mobility | skill`, `onPress`). Selected = lime fill + dark text; tones use their tint bg + colored text.
- **Badge** (`tone: custom | coach | builtin | pr | new`). Small, uppercase, tracked; built-in shows a lock glyph.
- **TextField** (`value`, `placeholder`, `focused`, `keyboardType`). Focused = lime border + caret. Variants for inline number/time.
- **Stepper** (`value`, `step`, `min`, `max`, `format` (e.g. mm:ss), `onChange`). − / value / + ; reuse for sets/reps/rest and the session editor.
- **Segmented** (`options`, `value`, `onChange`). Active = lime fill + dark text. 2–3 options.
- **Toggle** (`value`, `onChange`). ON = lime track + dark knob; OFF = `#23262F` track + `#8a8d99` knob (46×28).
- **Checkbox** (`checked`). Lime box + dark check when on; outline `#2a2d36` when off.
- **Card** (`tone: panel | elevated | accent`, `padding`). Panel `#14161B` + border `#23262F`, radius 16–18.
- **ListRow** (`leadingIcon`, `title`, `meta`, `trailing: chevron | check | none`, `selected`, `onPress`). Selected = lime-tint bg + `#2C3424` border.
- **StatTile** (`value`, `label`, `tone`). Big Space Grotesk numeral.
- **Sheet** (bottom sheet: handle + title + content; backdrop scrim). Radius 26; slide-up.
- **Toast** / **UndoToast** (`message`, `actionLabel`, `onAction`, `duration`). See the State-kit bundle for the undo variant (countdown ring).
- **Banner** (`tone: offline | info | success`). Offline = amber on `#1E1A10`.
- **Ring** (`progress`, `size`, `color`, `label`). The cyan rest-timer ring + lime undo ring; `react-native-svg`.

## Tokens (extend `theme.ts`; don't inline)
- **Colors** — primary `#C6F24E` / on-lime `#0A0B0E` / tint `rgba(198,242,78,.12)` / strong tint `#1B1E14` / border `#2C3424`; info(cyan) `#56E0F0` / `rgba(86,224,240,.1)`; success `#34D399`; accent(amber) `#FBBF24` / `#1E1A10` / `#3a3322`; danger `#FB7185` / `#241317` / `#3a2226`. Surfaces: bg `#0A0B0E`, panel `#14161B`, inset `#0E0F13`, elevated `#1A1D24`, hairline `#23262F`, skeleton `#1c1e25`. Text `#F2F3F5` / subtext `#9A9DAB` / muted `#6B6E7A` / faint `#5B5E6B`.
- **Type** — Space Grotesk (display/headings/numerals): 32/700, 22/700, 40 numeral; DM Sans (body/labels): 16/14, section label 10/600 tracked 1.4.
- **Radius** — control/chip 10–14, card 16–18, sheet 26, pill/full. **Spacing** — 4/8/12/16/20/24. **Shadow** — sm card; lg sheet/modal `0 28px 60px rgba(0,0,0,.6)`.
- **Motion** — press scale 0.98; sheet/toast slide-up ~0.35s; respect reduced-motion.

## Notes
- Build on top of the existing `theme` object and the current `components/common/Button.tsx` etc. — refactor those toward this kit rather than forking.
- Icons via Ionicons; the kit's CSS-shape glyphs in the mock are placeholders.
- Document each component (props + variants) in a short MDX/Storybook-style file or a `components/ui/README.md` so the system stays the source of truth.

## Target files
- New `components/ui/*` (Button, Chip, Badge, TextField, Stepper, Segmented, Toggle, Checkbox, Card, ListRow, StatTile, Sheet, Toast, Banner, Ring).
- `theme/theme.ts` — ensure every token above exists and is named.
- Migrate `components/common/*` and feature components onto the kit incrementally.
