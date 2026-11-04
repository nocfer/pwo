# 01 — Photo Media on the Exercise form

**What to build:** The tracer bullet. On the Exercise form, the user can add a photo (take
one or pick one), see it, open it full screen, replace it and remove it. It survives an
app restart. Video, Library and Workout display, and file cleanup come later.

Design is variant B from the prototype (`prototype/exercise-media`, `6d137a8`): see
`ProtoFormMedia` variant `B` and `Viewer` in
`components/prototype/ExerciseMediaPrototype.tsx`. Rewrite properly; don't copy it.

**Blocked by:** None

**Status:** resolved

- [x] A migration adds Media to the `exercises` table (kind, file name, optional
      duration). The `Exercise` type exposes it as an optional `media`.
- [x] The Exercises Repository can set and clear an Exercise's Media without changing
      its `updatedAt`, and signals readers after the write.
- [ ] Photos are resized to 1080 px on the long edge, saved as JPEG ~0.7 under a media
      folder in the documents directory, and stored by file name, not by absolute URI.
- [x] Replacing or removing Media deletes the old file after the database write
      succeeds. A failed write leaves the old Media and its file in place.
- [x] The form has a "Media" section under Icon (56 px tile, label, trash, Add/Replace
      chip). Add/Replace opens a sheet offering "Take photo" and "Choose from library".
- [ ] Tapping the thumbnail opens a full-screen viewer that closes on tap.
- [ ] If camera or photo access is denied, a toast offers "Open Settings" and the
      Exercise is unchanged.
- [x] Creating a new Exercise with Media works: the file is attached once the Exercise
      is saved, and discarded if the form is cancelled.
- [x] A Backup omits Media and restoring one never changes it. Tests cover a restore
      onto an Exercise that has Media, including the fold-by-name case.
- [x] Nothing Media-related renders on web.
- [x] `expo-image-picker` and `expo-image-manipulator` are added with their config
      plugin and iOS usage strings (camera, photo library).

## Comments

### 2026-11-04 — implemented, device checks pending

What landed (branch `worktree-agent-a31be11cba7ae6a55`):

- Migration 5 `exercise-media` adds `media_kind` (photo/video), `media_file` and
  `media_duration_seconds` to `exercises`; `Exercise.media?: ExerciseMedia`.
- `ExercisesRepository.setMedia(id, media | null)` writes Media without touching
  `updatedAt`, signals readers, and answers with the Media it replaced. `update`
  now skips the write (and keeps `updatedAt`) when no field changed, so saving
  only a new photo can't beat a Backup's newer edit.
- `lib/exerciseMedia.ts` `saveExercise(exercises, removeFile, input)`: saves the
  Exercise, then its Media; deletes the replaced file only after the commit.
  Also `photoResize` (1080 px long edge). Tested on the in-memory driver with a
  fake `removeFile`.
- `lib/mediaFiles.ts` (device): `pickPhoto`, `importPhoto` (JPEG 0.7 into
  `Documents/media/<uuid>.jpg`), `mediaUri(fileName)`, `removeMediaFile`
  (best effort, never throws).
- `components/media/MediaViewer.tsx` (full screen, tap closes) and
  `components/media/MediaThumbnail.tsx` (fills its parent, opens the viewer):
  the seams for tickets 02 and 03.
- `components/data/forms/MediaField.tsx`: variant B row under Icon; hidden on
  web. A photo picked on the form is a draft: deleted when replaced, removed,
  or when the form closes unsaved (cancel, back gesture, or an import that
  finishes after close).
- Backup leaves `media` out; restore never writes it. Tests cover newer-wins,
  fold-by-name, and a file that carries `media` anyway.

Deviations / known limits:
- The denied toast is a tappable toast reading "Open Settings" (the toast library
  has no action button).
- Saving a new Exercise with Media is two transactions (create, then setMedia).
  If the second failed, a retry would hit "name already in use".
- The iOS microphone string is still the expo-image-picker default; ticket 02
  sets it.

Device checks still to do (boxes left unticked): photo is ~1080 px / JPEG 0.7
with the right EXIF orientation; tapping the thumbnail opens the viewer (not the
sheet) and a tap closes it; denying camera or photos shows the toast and it
opens Settings (also check iOS "limited" photo access); the picker opens over
the sheet on iOS; the photo survives an app restart and an update.

**Resolved 2026-11-04.** Verified by the user on device (Motorola, Android 16) and merged to `main`.
