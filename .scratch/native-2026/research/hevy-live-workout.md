# Research: the live-workout screen of Hevy, November 2026

Gathered 2026-11-04. Feeds tickets 04, 05, 07.

## Identification — read this first

**There is no app called "Heavy".** Neither store has a strength app under that
name (checked 2026-11-04): the iTunes Search API returns only HeavySet, Heavy
Data, HeavyLift, HeavyLifting, Heavy Protocol, HeavyTrack and *Workout Planner –
Heavy*; `com.heavy.app` on Play is a news app; `heavysports.com` is a
powerlifting media site. The screen described as "the heavy app" matches
**Hevy** (Hevy Studios S.L., App Store `id1458862350`, v3.2.4, 2026-10-28).

Everything below is Hevy, from first-party screenshots.

## Top → bottom: Hevy live workout

1. Status bar.
2. **Nav row (~44pt)**: chevron-down (left) · elapsed timer "24s" · stopwatch
   glyph (opens a duration sheet) · **"Finish" pill** (right).
3. **Stats strip**: three equal columns — Duration (live) · Volume · Sets — each
   an ~11pt grey label above a ~15pt value.
4. Optional workout note (grey, 1–2 lines).
5. **Exercise card, repeated**: thumbnail · exercise name in semibold (~18–20pt)
   · overflow menu · pills "Rest: 2min 15s" and "Note" · pinned note lines.
6. **Set table**: `SET · PREVIOUS · KG · REPS · RPE · ✓`. Warm-up rows carry a
   "W". PREVIOUS is grey and read-only ("60kg × 8"). KG and REPS are bordered
   inline fields, **already filled** with the previous set's values. RPE is a
   small gauge button.
7. Full-width grey **"+ Add Set"** row; the next exercise card starts
   immediately below, usually with just its thumbnail and title above the fold.
8. Full-width filled **"+ Add Exercise"** button at the bottom of the content.
9. Native tab bar.

**Nothing dominates.** There is no hero number and no focus card. The screen is a
dense, scannable table, and the largest thing on it is the exercise *name*.

## Answers

2. **Logging.** Tap a KG or REPS box → keyboard rises with the caret in that
   field → type → tap the ✓ at the row end. The row turns green, the check fills,
   rest starts. **No auto-advance**: the next row does not promote itself.
   Prefill is real (fields + grey PREVIOUS column). There is **no single big
   primary action** — the repeated action is the per-row ✓.
3. **Rest.** An **inline docked bar**: thin progress line, then
   `-15 · 02:11 · +15 · Skip`, sitting above the keyboard (and above the tab bar
   when idle — this exact state is unconfirmed). It shows no next-set or
   next-exercise preview in-app; that lives in the Live Activity. Tapping the
   stopwatch opens a **bottom sheet** with a wheel picker (5s–5min) and Done.
   Timer is per exercise, suppressed when the next set is a drop set; at zero it
   fires a local notification and sound.
4. **Other exercises.** All visible, all expanded, in one continuous vertical
   scroll, each with its own full set table. No accordion, no rail, no "plan"
   control. Supersets use smart superset scrolling.
5. **Typography.** Pure system font. One accent blue for interactive text, one
   green for completed. Hierarchy: exercise name → set numerals (~17pt, roughly
   1.2× body) → grey PREVIOUS → ~11pt grey column headers. Whitespace is tight:
   ~30–40 tappable elements fill one screen.
6. **Eye path**: chevron/timer → stats strip → exercise name → current row → ✓ →
   docked rest bar.
7. **2026-native.** Liquid Glass shipped July 2026 alongside a Material 3 Android
   rebuild; native tab bar; SF Symbols; Live Activity / Dynamic Island card
   showing elapsed time, "Bench Press (Barbell) — Set 2 of 6", "40 kg × 5 reps",
   a check button and the rest countdown with ±15/skip. Dynamic Type and haptics:
   no public evidence.

## What this implies for PWO

- The problem in the current session screen is **inflation**, not under-focus:
  40px numerals in 90px rows versus Hevy's ~1.2× body numerals, five identical
  rows eating the viewport, and the only real action pushed into a bar.
- Per-row ✓ is sufficient; a bottom "Log" bar duplicates it and costs safe area.
- Rest belongs inline and docked, not as a full-screen takeover.
- Prefill + a read-only previous column replaces free-hanging "Last · X × Y"
  shorthand.
- Density is the lesson to copy, not the all-expanded scroll: PWO sessions are
  ~6 exercises × 4–5 sets, so the accordion stays and one exercise expands.

Sources: <https://apps.apple.com/us/app/id1458862350> ·
<https://hevyapp.com/features/track-workouts> ·
<https://hevyapp.com/features/workout-rest-timer> ·
<https://hevyapp.com/features/workout-set-types> ·
<https://hevyapp.com/features/live-activity> ·
<https://hevyapp.com/community-updates/july-26>
