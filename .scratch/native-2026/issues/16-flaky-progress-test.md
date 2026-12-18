# 16: The progress test has a wall-clock budget

Type: task
Status: resolved
Blocked by: —

## Question

`__tests__/lib/repositories/progress.test.ts` asserts that a query finishes in
under 500 ms of wall-clock time:

```ts
const started = performance.now()
… query …
expect(performance.now() - started).toBeLessThan(500)
```

It flaked twice while another build was compiling (516 ms, 553 ms) and failed at
717 ms on a tree with no changes at all — so the assertion tests the machine, not
the code. CI will surface this at random and someone will re-run it until green,
which is worse than no assertion.

Decide and do:

- Replace the budget with something load-independent (count the queries executed,
  assert the index is used, or move the budget to a benchmark that is not part of
  the test gate).
- If a performance guard is genuinely wanted, make it structural — e.g. assert the
  repository performs one query rather than N — so it cannot fail because a
  colleague ran a Gradle build.
- Grep for other `performance.now()` / `Date.now()` budgets in `__tests__/` and fix
  them in the same pass.

## Answer

The 500 ms budget is gone. `Progress: a heavy user` now seeds the same ~1,000
Sessions / ~30,000 Sets (kept, so the guard is still exercised at real size) and
asserts the two things the budget was standing in for, both counted at the Driver
seam rather than timed:

- **One statement per read, whatever the history.** `vi.spyOn(local.store.driver,
  'query')` records the SQL behind each of the nine reads the Statistics tab,
  Home and a Session start issue (`overview`, `week`, `consistency`, `program`,
  `prs`, filtered `prs`, `progression`, `exercisesWithData`, `prefill`). The
  statements are captured once at 4 Sessions and once at 1,000, and must be
  identical in count, order and text — an N+1 or per-row query changes them.
  Each read must also be exactly one statement, so a stable count above one
  cannot hide.
- **Sets are folded inside SQL.** Row counts handed back by the Driver are
  asserted: `overview` gets one row per Session (1,000, not 30,000), `week`
  only this week's Sessions, `exercisesWithData` one row per Exercise (40),
  `prefill` one row per requested Exercise (8), and `prs` one row per Set
  (30,000) — never a Set × Session product.

No production seam was needed: `LocalStore` already exposes `driver` as "the
engine underneath — for diagnostics", and the progress repository takes that same
Driver, so spying on `driver.query` observes exactly what the repository asks
SQLite for. No production code changed.

Other timed assertions in `__tests__/`: none of the budget kind. The only
`Date.now()` uses are `__tests__/lib/workout-persistence.test.ts`,
`__tests__/integration/workout-persistence.test.ts` and
`__tests__/hooks/workout/useWorkoutPersistence.test.ts`, where they build
`startedAt` / `completedAt` fixtures or compare a restored timestamp against one
— data, not elapsed-time assertions. `performance.now()` appeared only here.

Verified: `npx vitest run __tests__/lib/repositories/progress.test.ts` three
times, 22/22 each; `npx vitest run` 548/548 (547 + the split heavy-user test);
`npx tsc --noEmit` clean.

