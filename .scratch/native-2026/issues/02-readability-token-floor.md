# 02: Apply the readability token floor

Type: task
Status: open
Blocked by: —

## Question

Not a decision — `.scratch/readability-v2/spec.md` already decided this and it was
never built. Apply its token map to `theme/theme.ts` exactly: three surfaces
(`#0B0C10` → `#1C1F27` → `#2A2E39`), borders at ~1.6:1 (`#3A3F4C` / `#454B59`),
three text levels (`#F2F3F5` / `#A3A6B4` / `#8A8D9A`), `borderSelected` +
`selectedBar`, and re-check `phases.*Bg` against the new surface so they still
read as tints rather than holes.

Values only. No component changes, no layout changes, no typographic ramp — those
belong to 04 and 08. The 12px minimum and the selected-state rule are enabled by
this ticket but enforced later, where the rows are rebuilt.

This ticket **is** `.scratch/readability-v2/issues/01-theme-tokens.md`: resolve
both when it lands.

## Answer

<!-- the final token values, anything that had to deviate from the spec, and the
     contested pairs re-checked (text-on-surface, selected row, lime on tint) -->
