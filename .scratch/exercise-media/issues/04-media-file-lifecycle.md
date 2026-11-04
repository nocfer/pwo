# 04 — Media file lifecycle

**What to build:** No Media file outlives the Exercise that owns it, and nothing is left
behind by a crash.

**Blocked by:** 01

**Status:** resolved

- [x] Deleting an Exercise deletes its Media files (and thumbnail) after the database
      delete commits.
- [ ] On app start, a sweep deletes any file in the media folder that no Exercise
      references. It runs off the critical path and never blocks first render.
- [x] The sweep never deletes a file that a pending create (ticket 01's
      attach-on-save) is about to reference.
- [x] Tests cover the sweep against the in-memory driver with a fake file listing.

## Comments

### 2026-11-04: implemented, device checks pending

What landed (branch `worktree-agent-ac996f550ed8a666a`):

- `ExercisesRepository.remove(ids)` now answers with the removed Exercises'
  Media (`DELETE … RETURNING *`). `deleteExercises(exercises, removeFile, ids)`
  in `lib/exerciseMedia.ts` deletes the files only after that commit; a refused
  delete touches no file. `useDataActions.deleteExercise(s)` go through it, and
  this is the only Exercise delete path (restore and Program import never delete).
- `mediaFileNames(media)` in `lib/exerciseMedia.ts` is the one place that says
  which files a Media owns. `removeMediaFile` (delete and replace-on-save) and the
  sweep both use it. **Ticket 02 must add the video's thumbnail there**, or the
  sweep will delete thumbnails on the next launch.
- `sweepMediaFiles(exercises, files, deleteFile)` deletes each listed file no
  Exercise references. `components/media/MediaSweep.tsx` (mounted in
  `app/_layout.tsx` inside `RepositoryProvider`) lists the media folder
  synchronously when the module loads, then sweeps once the LocalStore is ready,
  off the render path.
- Pending drafts: the folder is listed once at launch, before any form can open,
  so a photo picked on a form is never in the listing. A listed file comes from
  an earlier run, and no open form can still be holding it. I chose this over a
  grace period because a file's mtime can't be trusted: a picked video may keep
  the source file's date.
- `lib/mediaFiles.ts` adds `listMediaFiles()` and `deleteMediaFileNamed(name)`.
  Neither throws; on web the listing is empty.

Known limit: a dev fast refresh of `MediaSweep.tsx` lists the folder again in the
middle of a session, and could then sweep the photo on an open form. A full
reload closes the form anyway.

Device checks still to do (box left unticked): deleting an Exercise with a photo
removes the file from `Documents/media/`; an orphan dropped into that folder is
gone after the next launch, and the photo of a saved Exercise is kept; start-up
is no slower.

**Resolved 2026-11-04.** Verified by the user on device (Motorola, Android 16) and merged to `main`.
