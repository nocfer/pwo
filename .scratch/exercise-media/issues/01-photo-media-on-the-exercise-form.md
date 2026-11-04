# 01 — Photo Media on the Exercise form

**What to build:** The tracer bullet. On the Exercise form, the user can add a photo (take
one or pick one), see it, open it full screen, replace it and remove it. It survives an
app restart. Video, Library and Session display, and file cleanup come later.

Design is variant B from the prototype (`prototype/exercise-media`, `6d137a8`): see
`ProtoFormMedia` variant `B` and `Viewer` in
`components/prototype/ExerciseMediaPrototype.tsx`. Rewrite properly; don't copy it.

**Blocked by:** None

**Status:** ready-for-agent

- [ ] A migration adds Media to the `exercises` table (kind, file name, optional
      duration). The `Exercise` type exposes it as an optional `media`.
- [ ] The Exercises Repository can set and clear an Exercise's Media without changing
      its `updatedAt`, and signals readers after the write.
- [ ] Photos are resized to 1080 px on the long edge, saved as JPEG ~0.7 under a media
      folder in the documents directory, and stored by file name, not by absolute URI.
- [ ] Replacing or removing Media deletes the old file after the database write
      succeeds. A failed write leaves the old Media and its file in place.
- [ ] The form has a "Media" section under Icon (56 px tile, label, trash, Add/Replace
      chip). Add/Replace opens a sheet offering "Take photo" and "Choose from library".
- [ ] Tapping the thumbnail opens a full-screen viewer that closes on tap.
- [ ] If camera or photo access is denied, a toast offers "Open Settings" and the
      Exercise is unchanged.
- [ ] Creating a new Exercise with Media works: the file is attached once the Exercise
      is saved, and discarded if the form is cancelled.
- [ ] A Backup omits Media and restoring one never changes it. Tests cover a restore
      onto an Exercise that has Media, including the fold-by-name case.
- [ ] Nothing Media-related renders on web.
- [ ] `expo-image-picker` and `expo-image-manipulator` are added with their config
      plugin and iOS usage strings (camera, photo library).

## Comments
