# Handoff: Timed Exercise Execution

## Overview
Adds the **timed-exercise** path to the redesigned ("Flow") Workout Session. The session redesign only handled **reps × weight** sets; exercises with `durationSeconds` (planks, carries, holds, intervals) need a different active set — a hold timer instead of a weight/reps keypad. Same Flow layout, same one-tap rhythm: **Start → live hold → auto-complete → rest**.

This is an **extension of the Session redesign** (`design_handoff_workout_session`), not a standalone screen — implement it alongside / after that bundle. It also lines up with the **New Program builder's** Advanced "Timed" toggle (`design_handoff_library` → `New Program Builder v2`), which is what produces timed blocks.

Assumes the app-wide theme (lime/cyan + Space Grotesk) is in. Lime is a *light* color → dark content on lime fills.

### Files
- **`Timed Exercise Execution.dc.html`** — canvas, 4 frames: Ready, Holding (live count-up), Hold complete → rest, and how it appears in the Flow list (incl. a mixed reps+timed program). The hold timer is live.
- `support.js` — to open it in a browser.

## Fidelity
High-fidelity. The ring is a CSS `conic-gradient` in the mock; in RN use `react-native-svg` / Reanimated.

---

## The model branch
A set is **timed** when its exercise/block carries `durationSeconds` (vs `targetReps`). Everything in the session that was "weight × reps + Log" swaps to "target duration + Start/Hold"; **rest, prefill, completion, PR logic, and the list all stay identical**. Treat it as a `mode: 'reps' | 'timed'` branch on the active set, derived from the block — no separate flow.

## States (match the frames)

### T1 · Timed set ready (focus / active row)
- A **"TIMED HOLD"** tag (cyan) replaces the weight/reps tiles.
- The **target duration** (`m:ss`, e.g. 0:45) sits in the center of an (empty) ring.
- "Last time · 0:40" prefill reference (from history, same as reps prefill).
- Primary button is **Start hold** (play icon) instead of **Log Set**.
- Tapping the duration opens the **stepper** to adjust the target (reuse the inline editor; format mm:ss, step 5s).

### T2 · Holding (live)
- A **lime count-up ring** fills toward the target; big `m:ss` center + "of 0:45" sub. (Count-up to target shown here; a count-down variant is equally valid — pick one and keep it consistent. Count-up reads naturally for "hold as long as / at least N".)
- Controls: **Pause** (freezes the hold) and **Done early** (completes at the elapsed time, logging the actual seconds held).
- At the target, **auto-complete**: fire `notifySuccess` haptic + the rest-timer-finished cue, then go to T3. Keep the screen awake during a hold (`expo-keep-awake`).

### T3 · Hold complete → rest
- Same success pop as a logged rep set: "Set 1 held · 0:45", a delta vs last ("+5s vs last"), "n sets to go".
- Hands off to the **rest timer** exactly like reps sets; the next set is prefilled as a hold.

### T4 · In the Flow list
- The exercise row carries a **"TIMED"** badge; the set table shows a single **HOLD** column with `m:ss` per set (no weight/reps columns).
- Per-set trailing control is a **play ▶** to start (vs the check for reps); completed sets show the green check, pending an empty box.
- The bottom action bar reads "SET k · {exercise} · Hold m:ss" with a **Start** button.
- **Mixed programs** work: timed and reps exercises coexist in one session (the frame shows Plank Hold + Hanging Leg Raise). The list/footer just render per the active set's mode.

## Reducer / state notes
- The existing `workoutReducer` actions still apply: `CONFIRM_SET` (records actual `durationSeconds` held), `START_REST_TIMER`, `SKIP_SET`, completion. Add the equivalent of `LOG_SET` for duration (store seconds held) — or generalize the set payload to `{ weight?, reps?, durationSeconds? }`.
- A new transient timer drives the hold (like `useRestTimer`): start on **Start hold**, tick, pause/resume, auto-complete at target or stop on **Done early** with the elapsed value.
- PR/volume: timed exercises PR on **longest hold** (max duration), not weight×reps — branch the recap/PR calc accordingly.

## Design tokens
- Hold ring/active: lime `#C6F24E` over track `#1A1E24`; "TIMED" tag cyan `#56E0F0` on `rgba(86,224,240,.1)`. Success `#34D399`. Surfaces/text per the system (bg `#0A0B0E`, panel `#14161B`, hairline `#23262F`, text `#F2F3F5` / `#9A9DAB` / `#6B6E7A` / `#5B5E6B`).
- Numerals Space Grotesk tabular-nums; labels DM Sans.

## Target files
- `app/programs/[id]/session/[index].tsx` + `components/workout/*` — branch the active-set UI on `mode`; add the hold timer + Start/Pause/Done-early; swap the set-row column + trailing control for timed exercises.
- `context/workoutReducer.ts` + `types/workout.ts` — duration in the set payload + a "log duration" path; PR-by-duration.
- A new `hooks/workout/useHoldTimer.ts` (mirrors `useRestTimer`): start/pause/resume/auto-complete; `expo-keep-awake` during a hold.
- Ties to `components/data/forms/ProgramForm.tsx` (Advanced → Timed) which sets `durationSeconds` on the block.
