# 02 — Video Media

**What to build:** The user can record a video of up to 15 s or pick one from the
library. The video gets a still thumbnail and plays muted and looping in the full-screen
viewer.

**Blocked by:** 01

**Status:** resolved

- [ ] The add sheet offers "Record video". Recording stops at 15 s
      (`videoMaxDuration`), at medium quality.
- [ ] Picking from the library accepts videos. One longer than 15 s is refused with a
      toast. (Trimming is out of scope.)
- [ ] A thumbnail is generated once on save (`expo-video` `generateThumbnailsAsync`),
      stored next to the video and deleted with it.
- [x] The form row reads `Video · 0:12`, and every video thumbnail shows a small play
      badge.
- [ ] The viewer plays video muted, looping, starting immediately, with no controls.
      The player is released when the viewer closes.
- [x] `expo-video` is added with its config plugin; the iOS microphone usage string is
      present because the camera records audio.
- [x] Recorded files keep their audio track; nothing ever plays it (see the spec,
      "Resolved after writing").

## Comments

### 2026-11-04 — implemented, device checks pending

What landed (branch `worktree-agent-ae5b531b4434c802d`, merged with
`feature/exercise-media` at `bc2da87`):

- The add sheet has "Take photo", "Record video" (`videoMaxDuration: 15`,
  `videoQuality: Medium`) and "Choose from library" (photos and videos).
  `lib/mediaFiles.ts` `pickMedia(source)` returns the picked asset;
  `importMedia(asset)` writes a photo or video into the media folder, or answers
  `'too-long'` and the form shows a toast.
- A video is moved into `Documents/media/<uuid>.<ext>` as it is (audio kept) and
  gets its thumbnail, `<uuid>.jpg` next to it: the first frame from
  `generateThumbnailsAsync` (max 320 px), saved as JPEG 0.7. If the thumbnail
  fails, both files are deleted and the error toast shows.
- `lib/exerciseMedia.ts`: `VIDEO_MAX_SECONDS`, `videoSeconds(durationMs)`
  (rounds, so a 15 s recording a frame over still fits), `thumbnailFileName`,
  and `mediaFileNames` now lists a video's thumbnail, so Exercise deletion,
  replacing/removing Media, draft cleanup and the start-up sweep (ticket 04) all
  treat the thumbnail as the video's. Tests cover all of it, including the sweep
  keeping a video's thumbnail.
- `MediaThumbnail` shows the thumbnail and a small play badge for a video, on
  every surface. The form row reads `Video · 0:12`.
- `MediaViewer` plays a video with `expo-video`: muted, looping, starts on
  open, no controls, `audioMixingMode: 'mixWithOthers'` so music keeps playing.
  The player is mounted only while the viewer is open, so closing releases it.
- `expo-video` is added with its config plugin; the iOS microphone string is set
  through expo-image-picker's `microphonePermission` (checked with
  `expo config --type introspect`).

Deviations / known limits:
- The thumbnail is generated once, when the video is picked, not on Save: the
  form treats the picked file as a draft (ticket 01), and the draft cleanup
  deletes the thumbnail too.
- `videoQuality` is iOS-only in expo-image-picker; Android records at the
  device default.
- A video whose length the picker doesn't report is accepted without a
  duration (the row then reads `Video`).

Device checks still to do: recording stops at 15 s and the file is medium
quality; a library video over 15 s shows the toast; the thumbnail appears on
the form, in the Library and on the Workout card with its play badge; the viewer
plays muted and looping straight away, a tap closes it, and the player stops;
music from another app keeps playing; iOS asks for the microphone with the new
string on first recording.

### 2026-11-04 — review: two limits kept as known limits

The review accepted these as they are; nothing is built for them:
- Android records at the device's default quality. `videoQuality` works only
  on iOS.
- A picked video with an unknown duration is accepted, with no duration stored.

**Resolved 2026-11-04.** Verified by the user on device (Motorola, Android 16) and merged to `main`.
