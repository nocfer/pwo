# 08: Rebuild the session screen

Type: task
Status: open
Blocked by: 02, 04, 05

## Question

Implement what 04 and 05 decided, on the tokens from 02. This is the ticket the
whole effort is named after: the screen that "makes no sense in proportions,
texts and ordering".

Scope, in `components/workout/` and
`app/programs/[id]/session/[index].tsx`:

- `WorkoutHeader` → the stats-strip model: elapsed, volume, sets; no truncated
  program name competing with two pills.
- `ExerciseAccordionItem` + `SetRow` → dense rows: prefilled values, read-only
  previous, ~1.2× numerals, 12px floor, three text levels, current set marked by
  border + left bar + tint.
- Delete `LogActionBar` and its safe-area defect (audit §A2) with it. Per-row ✓
  is the action.
- Remove the reorder controls from the live session; keep `moveExercise` for the
  editors that already use it.
- `RestSheet` / `HoldActionBar` → whatever 05 chose, with `insets.bottom` handled
  once (audit §A3, §A4).
- `InlineSetEditor` → native-capable presentation if 03 says so, otherwise
  restyled; holds and Skip/Unlog move into the row's overflow menu.
- Keep every behaviour that carries data honesty: unlog, restore, skip, add set,
  per-set rest, timed holds, PR detection, the end-workout confirmation, and the
  MMKV persistence path. This ticket changes presentation, not the reducer.
- Update the tests that assert on the old components' structure, and the
  `ui-audit` findings that this ticket closes.

Acceptance: a session is completable end to end on device with one tap per set;
no element is clipped by the nav bar; the screen is legible at 1.3× Dynamic Type.

## Answer

<!-- what shipped, what was deliberately dropped, the tests updated, screenshots -->
