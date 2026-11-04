# 01: Theme tokens follow the readability v2 scale

**What to build:** Update `theme/theme.ts` to the token mapping in `../spec.md`. Values only — no component changes in this ticket. Add `borderSelected` and `selectedBar`. Re-check `phases.*Bg` against the new surface.

**Blocked by:** None (can start immediately).

**Status:** ready-for-human

- [x] Every token in the spec's mapping table has its new value
- [x] `borderSelected` and `selectedBar` exist and are exported with the theme types
- [x] No component file gains a literal hex as a side effect
- [ ] `npm test` and lint pass; any snapshot / colour assertions updated deliberately, not blanket-regenerated

## Comments

- Tokens updated on branch `readability-v2` (uncommitted). `borderSelected` added to colors, `selectedBar: 4` added to spacing. `phases.*Bg` recomputed as 10% tints over #1C1F27 (warmup #322A29, working #2D342B, break #22323B, done #1E3132). `faint` kept as deprecated alias of `muted`.
- `tsc --noEmit` passes. `vitest` could not run in the agent's Linux sandbox (macOS-native rollup binary in node_modules) — run `npm test` and `npm run lint` locally. No test or component hardcodes the old hex values.
