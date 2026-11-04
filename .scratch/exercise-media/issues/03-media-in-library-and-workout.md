# 03 — Media in Library rows and the Workout card

**What to build:** Wherever an Exercise appears in the Library and on the expanded
Workout card, its Media shows as a thumbnail that opens the full-screen viewer.

Design is variant B from the prototype: `ProtoRowIcon` and `ProtoSessionMedia` slot
`lead`.

**Blocked by:** 01

**Status:** resolved

- [ ] Library exercise rows fill the 40 px icon tile with the thumbnail and fall back to
      the icon when there is no Media.
- [ ] The expanded Workout card (reps, timed-table and timed-hold layouts) shows a 40 px
      rounded thumbnail before the Exercise name. Tapping it opens the viewer without
      changing the Workout's state.
- [x] The Workout reads Media by Exercise id from the LocalStore, not from MMKV. The
      in-flight Workout snapshot doesn't grow.
- [ ] Thumbnails use `expo-image` with memory and disk caching, so scrolling a long
      Library list doesn't decode full-size files.
- [x] Media changed mid-Workout shows up the next time the card renders.
- [x] The Live Activity and Android notification are unchanged.

## Comments

### 2026-11-04 — implemented, device checks pending

What landed (branch `worktree-agent-a9812eb73bc40f1b8`):

- `useExerciseMedia()` in `hooks/data/useExercises.ts`: a live map from
  Exercise id to Media, read from the LocalStore through `useExercises`.
  The Workout screen passes `media={mediaByExerciseId.get(ex.exerciseId)}`
  to each card. `ExerciseState` and the MMKV snapshot are unchanged. Tests
  run on the in-memory store: the map skips Exercises without Media, and it
  picks up `setMedia` (set and clear) while mounted.
- `ExerciseAccordionItem` takes an optional `media` prop and shows a 40 px
  rounded `MediaThumbnail` before the name in the reps, timed-table and
  timed-hold layouts. Collapsed cards stay text-only. The thumbnail has its
  own Pressable and the header has no handler, so a tap opens the viewer and
  nothing else.
- Library: `DataList` passes `media` through, and `SearchableList` fills the
  40 px icon tile with the thumbnail, falling back to the icon. In selection
  mode the tile ignores touches, so a tap selects the row.
- `MediaThumbnail` gets one line, `cachePolicy="memory-disk"`. It now
  applies to the form's 56 px thumbnail too.
- Live Activity and Android notification code is untouched.

Deviations / known limits:
- Rows load the 1080 px photo and rely on expo-image downscaling it on
  decode plus its memory cache. There is no separate small still; the disk
  cache does little for local `file://` URIs.
- The exercise picker inside the Program editor (`ProgramForm.tsx`) still
  shows the icon tile only. The ticket scopes Library rows.
- The hook test copies the fake-React harness from `useLiveQuery.test.ts`
  and adds `useMemo`. Move it to `__tests__/helpers/` if a third copy shows
  up.

Device checks still to do (boxes left unticked): Library rows show the
photo in the tile and the icon otherwise; tapping a row thumbnail opens the
viewer; the expanded card thumbnail in all three layouts opens the viewer
and leaves the Workout (timers, active set) as it was; a long Library list
scrolls smoothly with many photos.

**Resolved 2026-11-04.** Verified by the user on device (Motorola, Android 16) and merged to `main`.
