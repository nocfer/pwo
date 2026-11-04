# 03: Selected and current items are unmissable

**What to build:** One shared selected style (e.g. in `lib/utils/selection.ts` or a `SelectableRow`), used everywhere a row/card can be selected or *current*: tint fill `primaryTint`, `borderWidth: 1.5`, `borderColor: borderSelected`, plus a `selectedBar`-wide lime left edge (`borderLeftWidth` or an absolute 4 px view — whichever survives the row's border radius). Bump left padding so content doesn't shift visually.

Apply to: multi-select list rows (Library), the **active set row** in the workout session, the **current exercise card when collapsed**, focused text fields (lime border, no bar).

Completed rows: dim to secondary/tertiary text on background, keep the green check.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Selected vs unselected rows are distinguishable with the checkbox covered
- [ ] Active set and current collapsed exercise use the same shared style
- [ ] No per-component re-implementation of the tint/border combo remains
- [ ] Selection respects reduced-motion (no new animation added)
