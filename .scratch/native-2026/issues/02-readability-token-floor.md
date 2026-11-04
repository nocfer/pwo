# 02: Apply the readability token floor

Type: task
Status: resolved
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

Landed in `theme/theme.ts` only. One commit, values only — no component, layout,
font-size, typography or animation change.

### Final values

| Token(s) | Value |
|---|---|
| `background`, `inset`, `textInverse`, `primaryTextOn`, `session.appBg`, `session.onLime`, `session.collapsedPendingBg` | `#0B0C10` |
| `surface`, `session.panel` | `#1C1F27` |
| `surfaceElevated`, `surfaceOverlay`, `skeleton`, `disabledBg`, `session.elevated`, `session.controlBg`, `session.badgeUpNextBg`, `session.chevronBg`, `session.trackBg`, `session.ringTrack`, `heatmap[0]` | `#2A2E39` |
| `border`, `session.hairline`, `session.collapsedPendingBorder`, `skeletonHighlight` | `#3A3F4C` |
| `borderLight`, `session.pendingCheckBorder`, `session.editorBorder` | `#454B59` |
| `borderActive`, `session.activeBorder` | `#4A5626` |
| `text` / `subtext` / `muted` | `#F2F3F5` / `#A3A6B4` / `#8A8D9A` |
| `faint`, `session.faint`, `session.muted`, `session.skippedText`, `session.skippedNum`, `session.completedNum` | `#8A8D9A` (`faint` marked `@deprecated` in a comment; both names kept) |
| `session.subtext`, `session.chevronIcon` | `#A3A6B4` |
| `session.limeMutedText` | `#C3CC8E` |
| `primaryTint`, `session.limeTintBg` | `#222814` |
| `borderSelected` (new) | `#C6F24E` |
| `selectedBar` (new) | `4` |

`selectedBar` lives in a new top-level `selection = { selectedBar: 4 }` group,
exported as `theme.selection`. It is neither a radius nor a spacing step: the bar
is a fixed 4 px mark, and putting it on the `spacing` scale would have implied it
scales with layout density. `borderSelected` sits in `colors` next to
`borderActive`.

`primarySelection` and its contrast rationale (35% lime wash ≈6:1 for white text,
`lib/utils/selection.ts`) are unchanged — it is a wash over content, not a
surface, so the surface change does not affect it.

### Deviation from the spec (one cell)

`phases.workingBg`: table said `#222814`, shipped `#2D342B`. `#222814` measures
**1.08:1** against the new surface — the same non-separation the spec's own
Problem section rejects (panel `#14161B` on `#0A0B0E` = 1.04:1) — and it would
make the *active* phase the dimmest of the four chips. `primaryTint` and
`session.limeTintBg` keep `#222814` exactly as the table says; only the phase
chip tint deviates.

Not in the table, changed to stay in sync (derived, not re-decided):
`overlayGlass` `rgba(20,21,26,.95)` → `rgba(28,31,39,.95)`. It was literally the
old surface hex at 95%; leaving it would have kept an off-palette surface in the
sheet/toast layer. `skeleton`/`skeletonHighlight`/`heatmap[0]` follow their
explicit table rows.

### `phases.*Bg` re-check

Old values were pre-computed against `#14151A`. Against the new `#1C1F27` they
measured 1.03–1.07:1 and were *darker* than the surface — hue-tinted holes, not
tints. All four are now a 10% sRGB mix of the phase hue over `#1C1F27`:

| Phase | Old | New | vs new surface |
|---|---|---|---|
| warmup | `#1D1813` | `#322B29` | 1.19:1 |
| working | `#1B1E14` | `#2D342B` | 1.28:1 |
| break | `#151D20` | `#22323B` | 1.25:1 |
| done | `#161E1B` | `#1E3132` | 1.21:1 |

All four are now lighter than the surface (tint, not hole) and at equal weight,
so no phase reads stronger than another. Muted text on them is 3.88–4.20:1, so
the comment now says to use `subtext` or the phase colour on top, never `muted`.

### Contested pairs re-checked

- text on surface 14.8:1, on raised 12.2:1; subtext on surface 6.8:1.
- muted on surface 5.0:1, on raised 4.1:1 — hence "never on raised"; kept.
- `border` 1.57:1 and `borderLight` 1.89:1 vs surface (~1.6:1 target hit).
- `borderActive` 2.08:1; `primaryTint` 1.08:1 vs surface, so the lime tint alone
  still does not mark a row — this ticket only ships the tokens
  (`borderSelected` + `selectedBar`); the row rebuild in readability
  `03-selected-state` applies border + bar + tint together.
- lime on `primaryTint` 11.7:1, `limeMutedText` on `primaryTint` 8.9:1.

### Left alone (outside the table / this ticket)

Brand tints that are darker than the new surface (`dangerTint`,
`dangerTintBg`, `dangerEditorBg`, `cyanPanel`, `cyanControlBg`, `greenTintBg`,
`greenCheckBg`, `collapsedDoneBorder`, `addSetBorder`), `completedValue`
`#7C8A82` (a fourth gray outside the three-level scale), `doneBtnBg` `#2A2E38`,
`backdrop`/`editorScrim`/`overlay`. They are not in the mapping table and belong
to the surface tickets that consume them. `app.json`'s splash
`backgroundColor` is still `#0A0B0E`; it is not `theme/theme.ts` and prebuild is
out of scope here — the two are visually identical at near-black, no seam.

### Verification

```
$ npx tsc --noEmit
(exit 0, no output)

$ npx vitest run
 Test Files  45 passed (45)
      Tests  547 passed (547)

$ npx expo lint 2>&1 | tail -5
  163 |     } else {
  164 |       onPress()  react-hooks/immutability

✖ 75 problems (0 errors, 75 warnings)
```

The react-hooks warnings are pre-existing. No test, snapshot or
`lib/utils/selection.ts` encoded the old hexes (grep: zero literal old values
outside `theme/theme.ts`), so nothing else needed updating.

One caveat worth recording: `__tests__/lib/repositories/progress.test.ts`'s
"answers every aggregate quickly" case is a wall-clock budget (500 ms) and flaked
at 516–553 ms while the machine was loaded — it also failed at 717 ms on the
untouched tree, so it is not this change. The run quoted above is green.

