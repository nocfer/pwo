# 15: Adopt the React Compiler lint rules

Type: task
Status: open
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

<!-- per-rule count fixed, the patterns that replaced ref-during-render, and what
     stayed as an exception -->
