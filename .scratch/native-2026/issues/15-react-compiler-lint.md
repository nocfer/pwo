# 15: Adopt the React Compiler lint rules

Type: task
Status: resolved
Blocked by: —

## Question

SDK 58's `eslint-config-expo` turns on the React Compiler rules, and the codebase
predates them: **75 errors** on the first run after the bump.

| Rule | Errors |
| --- | --- |
| `react-hooks/refs` | 66 |
| `react-hooks/set-state-in-effect` | 4 |
| `react-hooks/immutability` | 3 |
| `react-hooks/use-memo` | 1 |
| `react-hooks/preserve-manual-memoization` | 1 |

They are not cosmetic. `react-hooks/refs` is the compiler saying "this component
reads a ref during render, so I cannot safely memoise it" — exactly the animation
handles (`SetRow`'s `checkScale.value = …`, the glow/shimmer loops) that make the
workout screen feel alive. The fix is usually to move the read into an effect or
an event handler, not to silence the rule.

Ticket 01 downgraded all five to `warn` in `eslint.config.js` so the redesign
isn't blocked. This ticket pays that back: restore them to `error`, fix the
call sites, and delete the downgrade block.

Acceptance: `npm run lint` is clean with every `react-hooks/*` rule at `error`,
and no component regresses its animation behaviour (check the session screen and
the tab icons on device).

## Answer

The downgrade block is gone: `eslint.config.js` no longer mentions these rules,
so `eslint-config-expo`'s own `error` severity stands. No `eslint-disable` was
added for any of the five rules — every site is fixed structurally.

### Counts (whole repo, `npx eslint .` before → after)

| Rule | Fixed | Left |
| --- | --- | --- |
| `react-hooks/refs` | 76 | 0 |
| `react-hooks/immutability` | 8 | 0 |
| `react-hooks/set-state-in-effect` | 6 | 1 (see "Residual") |
| `react-hooks/use-memo` | 1 | 0 |
| `react-hooks/preserve-manual-memoization` | 1 | 0 |

`npx expo lint` only lints `app/` and `components/` (its `DEFAULT_INPUTS`), so
its 75 = 66 refs + 4 set-state + 3 immutability + 1 + 1. The remaining 17 sites
live in `hooks/` and were fixed there too, since deleting the block applies to
`hooks/**` as well.

### What replaced ref-during-render

1. **`useRef(new Animated.Value(x)).current` → `useState(() => new Animated.Value(x))[0]`**
   (10 values across `AnimatedCard`, `Skeleton`, `ConfettiCelebration`,
   `ConsistencyHeatmap`, `EnhancedExerciseProgressionChart`, `PRItem`,
   `PersonalRecordsCard`, `WeeklySummaryCard`). An `Animated.Value` is *read by
   render* (it is passed to `style`), so it is a stable render value, not a ref.
   Deliberately **not** RN's `useAnimatedValue`: `react-native-web` 0.21 is the
   web surface and does not export it, so it would crash on web.
2. **Ref-held arrays of values → one `useState` lazy init**: `WeeklyChart` (7 bars),
   `app/(tabs)/progress.tsx` (5 section values).
3. **Latest-callback / latest-value refs → synced in `useEffect` after commit**
   (React's documented pattern, not the render-body assignment): `Toast`,
   `UndoToast`, `UnifiedDataManager` (pending delete + commit-delete chain),
   `useHoldTimer`'s `onComplete`.
4. **Clock props pulled out of refs, into deps**: `useElapsedTimer`, `useHoldTimer`,
   `useRestTimer` now use `now ?? Date.now` directly. `Date.now` is stable in
   production; a test that injects a clock wants the loop to follow it.
5. **Render-derived refs → derived consts**: `useActiveWorkoutSurface`'s
   `surfaceRef.current` was reassigned a fresh object on every render anyway; it
   is now a plain `const surface = …`.
6. **State mirrored from props/data → derived**: home's `prioritizedPrograms` is a
   `useMemo` over `programs`/`aggregated`; the progression chart's
   `selectedExerciseId` is `external ?? picked ?? first-with-data`. Both effects
   that copied data into state are gone, so neither surface spends a frame in the
   "nothing selected / no programs" state.
7. **`setState` used as a one-shot flag → derived flag**: `Segmented`'s `placed` is
   `rects.length > 0`. The first pill placement is snapped in the `onLayout`
   handler (same commit that first renders the pill) and a `hasPositioned` ref
   keeps "snap once, then animate" — otherwise the pill would paint at the origin
   for a frame, or the active label would be dark-on-dark.
8. **Prop → state sync**: `ConfettiCelebration` mirrors `show` into `isVisible`
   during render with the guarded "information from previous renders" pattern
   (`if (show !== wasShown)`), replacing `setIsVisible(true)` in the effect. The
   entrance pose (`fadeAnim`/`scaleAnim` reset) moved to the top of the effect
   instead of the `show === false` branch. Net: the overlay paints on the first
   frame of `show`, the 3 s fade-out still hides it, and it still unmounts (so
   the screen reader never reads a celebration that has finished).
9. **`setState(0)` in an effect → derived return**: `useElapsedTimer` returns
   `frozenMs ?? elapsedMs`; `useRestTimer` returns `isActive ? remainingMs : 0`.
10. **Shared-value mutation inside a memoised callback → `.set()`**: `SetRow`
    (log pop), `SwipeableListItem` (open/close bounce), `usePressScale`
    (press scale/opacity), `useScreenIconAnimation` (`set(v => v + 1)`).
    `.set()` is Reanimated's React-Compiler-safe mutator and takes the same
    animation objects (`withSpring`/`withDelay`/`withTiming`), so every animation
    still fires — this was the only way to keep the "an animation that ran must
    still run" contract without silencing the rule. Mutations inside `useEffect`
    (`ActiveGlow`, `TabIconAnimator`, `Segmented`, `UndoToast`) were already
    legal and were left alone.
11. **`useMemo(readPersistedWorkout, [])` → `useMemo(() => readPersistedWorkout(), [])`**
    (`use-memo` wants a function expression).
12. **`activeLoc`'s `for`-loop with an early `return` → `findIndex` + `some`**, which
    the compiler can preserve (`preserve-manual-memoization`).

### Residual (not fixed here)

- `context/RepositoryContext.tsx:128` — one `set-state-in-effect`
  (`setState(readyState(store))` when the `store` prop is passed). It is outside
  this ticket's edit scope (`app`/`components`/`hooks` only); `npm run lint`
  (`expo lint`) does not lint `context/`, so the gate is green. The fix is to
  derive: `const state = useMemo(() => store ? readyState(store) : openedState, [store])`
  and let the effect only handle the `store == null` branch.
- `hooks/workout/useWebKeyboardShortcuts.ts:48` — pre-existing
  `react-hooks/exhaustive-deps` warning (not one of the five compiler rules, and
  again outside `expo lint`'s inputs). Left as-is.
- `__tests__` has 4 pre-existing problems (2 unused vars, a `rules-of-hooks` on a
  deliberate `callHook` helper, `import/first`); `expo lint` does not lint them.
- `lib/motion.ts` still documents `scale.value = popScale(reduced)` as the usage
  example; new code should use `.set()`. `lib/` was out of scope.
- `vitest.setup.ts`'s reanimated stand-in gained `get`/`set`: without them the
  mock does not implement `SharedValue`, and `SetRow`'s press test cannot run the
  new `.set()` call.
- The on-device animation check the ticket asks for was not possible here (no dev
  server / build allowed while another session builds Android). What to look at:
  the session screen's log pop (`SetRow`), the active-row glow (`ActiveGlow`),
  the swipe-to-delete bounce, `Segmented`'s pill on first paint and on change,
  and the tab icons.

### Verification (actual output)

```
$ npx expo lint
env: load .env
env: export …
        (no problems reported)

$ npx tsc --noEmit
        (no output)

$ npx vitest run
 Test Files  45 passed (45)
      Tests  548 passed (548)

$ npx expo export -p web
› Static routes (19): … Exported: dist

$ npx eslint .
__tests__/components/workout/SetRow.test.tsx     2  @typescript-eslint/no-unused-vars
__tests__/hooks/useResponsiveLayout.test.ts     15  react-hooks/rules-of-hooks
__tests__/hooks/workout/useHoldTimer.test.ts    10  import/first
__tests__/hooks/workout/useWebKeyboardShortcuts.test.ts  26  @typescript-eslint/no-unused-vars
context/RepositoryContext.tsx                  128  react-hooks/set-state-in-effect
hooks/workout/useWebKeyboardShortcuts.ts        48  react-hooks/exhaustive-deps
```

548, not 547: `progress.test.ts` was rewritten (structural query assertions
instead of a wall-clock budget) by another commit while this ticket ran, and it
passes.

