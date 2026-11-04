# Handoff: Motion & Haptics language (global)

## Overview
Codify the app's **motion** and **haptics** into one shared language so interactions feel deliberate and identical everywhere. Today haptics are well-organized (`lib/haptics.ts`) but **motion is ad-hoc** — no duration/easing tokens, inconsistent transitions. This bundle defines motion tokens, signature transitions, and pairs them to the existing semantic haptics.

Assumes the app-wide theme (lime/cyan + Space Grotesk) is in. 

### Files
- **`Motion & Haptics.dc.html`** — styleguide canvas: duration scale + easing curves, **live looping** signature transitions, the haptics map (semantic→physical), and principles.
- `support.js` — to open it in a browser.

## Fidelity
High-fidelity reference. The motion specimens loop live — match their feel, not the exact CSS (recreate with Reanimated).

---

## Motion tokens (new — add to `theme.ts` as `theme.motion`)
**Durations:** `instant 80ms` · `fast 150ms` · `base 240ms` · `slow 350ms` · `celebrate 600ms`.
**Easings:** `standard cubic-bezier(0.4,0,0.2,1)` (most), `decelerate cubic-bezier(0,0,0.2,1)` (enters/sheets), `spring` (pops/success — use Reanimated `withSpring`, damping ~14 / stiffness ~180).

Use these everywhere instead of literal numbers. In RN: Reanimated `withTiming(v, { duration: theme.motion.base, easing: Easing.bezier(...) })` and `withSpring` for pops.

## Signature transitions (each maps to a token + a haptic)
| Transition | Spec | Token | Haptic |
|---|---|---|---|
| **Press** | scale 1→0.94, opacity dip | fast / standard | `buttonTap` (light) |
| **Sheet / bar enter** | translateY 18→0 + fade | base / decelerate | — (light on the action that opened it) |
| **Success pop** | scale 0→1.14→1 | celebrate / spring | `setComplete`/`createItem` (notifySuccess) |
| **Timer ring** | stroke offset, 1s linear ticks | per-second / linear | `restTimerFinished` (light) at 0 |
| **Active glow** | pulsing lime shadow, ~2.6s loop | loop | — (it's the live "log now" target) |
| **Skeleton shimmer** | sweep, ~1.6s loop | loop | — (loading only) |
| **List add/remove** | layout shift + fade; undo restores | base / standard | `deleteItem` (heavy) / `createItem` |
| **Tab / segment change** | crossfade + indicator slide | fast | `tabSwitch` (selection) |

Only the **live timer** and **active glow** may animate at idle; everything else animates a state change.

## Haptics map (already in `lib/haptics.ts` — keep, pair with motion)
- **Light** (impact light): button tap, item select, search/filter, pause, rest-timer finished, refresh, clear selection.
- **Medium** (impact medium): set confirmed, resume timer, update/duplicate, bulk select, swipe action.
- **Heavy** (impact heavy): **PR detected**, delete, bulk delete.
- **Notify success**: set/exercise/workout complete, create, import, form save, celebration.
- **Notify warning**: skip / cancel actions.
- **Notify error**: form validation error.
- **Selection**: tab switch, data-tab switch, navigation tap.

The semantic names (`haptics.setComplete`, etc.) are the API — call those, never `expo-haptics` directly.

## Principles
1. **Motion confirms, never decorates** — every animation marks a state change.
2. **Haptic is the event's echo** — fire the matching haptic at the same moment as the visual (success pop ↔ `notifySuccess`).
3. **Escalate weight with stakes** — light → routine, medium → confirm, heavy → PR/delete. Never heavy for routine taps.
4. **Respect the user** — honor OS **reduce-motion** (replace transforms with fades, kill loops) and the in-app haptics toggle; haptics already no-op on Android.

## Target files
- `theme/theme.ts` — add `theme.motion` (durations + easing factories). Single source for all timings.
- New `hooks/usePressScale.ts` (or a `Pressable` wrapper) — the press scale + light haptic, reused by every button/row.
- New `lib/motion.ts` — shared Reanimated presets (enter, pop, layout) referencing `theme.motion`.
- `lib/haptics.ts` — keep as the haptics API; ensure it reads the user's haptics setting.
- Apply across: session (log pop, glow, ring), lists (add/remove + undo), sheets/toasts/banners (enter), tabs/segments (change). Gate all of it behind a `useReducedMotion()` check.
