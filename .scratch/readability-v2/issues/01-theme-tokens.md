# 01: Theme tokens follow the readability v2 scale

**Status:** resolved

**What to build:** Update `theme/theme.ts` to the token mapping in `../spec.md`. Values only — no component changes in this ticket. Add `borderSelected` and `selectedBar`. Re-check `phases.*Bg` against the new surface.

**Blocked by:** None (can start immediately).

**Status:** ready-for-human

- [x] Every token in the spec's mapping table has its new value
- [x] `borderSelected` and `selectedBar` exist and are exported with the theme types
- [x] No component file gains a literal hex as a side effect
- [x] `npm test` and lint pass; any snapshot / colour assertions updated deliberately, not blanket-regenerated

## Comments

- Tokens updated on branch `readability-v2` (uncommitted). `borderSelected` added to colors, `selectedBar: 4` added to spacing. `phases.*Bg` recomputed as 10% tints over #1C1F27 (warmup #322A29, working #2D342B, break #22323B, done #1E3132). `faint` kept as deprecated alias of `muted`.
- `tsc --noEmit` passes. `vitest` could not run in the agent's Linux sandbox (macOS-native rollup binary in node_modules) — run `npm test` and `npm run lint` locally. No test or component hardcodes the old hex values.

## Answer

Landed in `theme/theme.ts` (commit on `native-2026/sdk-58`, via the native-2026
effort, ticket 02). Full resolution — final values, the one deviation from the
spec table (`phases.workingBg` `#222814` → `#2D342B`, because `#222814` is
1.08:1 on the new surface), the `phases.*Bg` re-mix, and the verification output
— is recorded in
[`.scratch/native-2026/issues/02-readability-token-floor.md`](../../native-2026/issues/02-readability-token-floor.md#answer).

Correction to the earlier comment above: `selectedBar` actually shipped in a new
top-level `selection` group (`theme.selection.selectedBar`), not `spacing` — it
is a fixed 4 px mark, not a step on the layout scale.

