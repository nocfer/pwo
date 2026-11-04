# 02 — Video Media

**What to build:** The user can record a video of up to 15 s or pick one from the
library. The video gets a still thumbnail and plays muted and looping in the full-screen
viewer.

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] The add sheet offers "Record video". Recording stops at 15 s
      (`videoMaxDuration`), at medium quality.
- [ ] Picking from the library accepts videos. One longer than 15 s is refused with a
      toast. (Trimming is out of scope.)
- [ ] A thumbnail is generated once on save (`expo-video` `generateThumbnailsAsync`),
      stored next to the video and deleted with it.
- [ ] The form row reads `Video · 0:12`, and every video thumbnail shows a small play
      badge.
- [ ] The viewer plays video muted, looping, starting immediately, with no controls.
      The player is released when the viewer closes.
- [ ] `expo-video` is added with its config plugin; the iOS microphone usage string is
      present because the camera records audio.
- [ ] Recorded files keep their audio track; nothing ever plays it (see the spec,
      "Resolved after writing").

## Comments
