# 03 — Media in Library rows and the Workout card

**What to build:** Wherever an Exercise appears in the Library and on the expanded
Workout card, its Media shows as a thumbnail that opens the full-screen viewer.

Design is variant B from the prototype: `ProtoRowIcon` and `ProtoSessionMedia` slot
`lead`.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] Library exercise rows fill the 40 px icon tile with the thumbnail and fall back to
      the icon when there is no Media.
- [ ] The expanded Workout card (reps, timed-table and timed-hold layouts) shows a 40 px
      rounded thumbnail before the Exercise name. Tapping it opens the viewer without
      changing the Workout's state.
- [ ] The Workout reads Media by Exercise id from the LocalStore, not from MMKV. The
      in-flight Workout snapshot doesn't grow.
- [ ] Thumbnails use `expo-image` with memory and disk caching, so scrolling a long
      Library list doesn't decode full-size files.
- [ ] Media changed mid-Workout shows up the next time the card renders.
- [ ] The Live Activity and Android notification are unchanged.

## Comments
