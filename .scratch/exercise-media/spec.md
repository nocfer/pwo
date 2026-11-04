# Exercise Media

Let the user attach one photo or short video to an Exercise, taken in the app or picked
from their library, so they remember how to perform it: the machine setup, the grip, the
range of motion. They see it while editing the Exercise, in the Library, and on the
current Exercise during a Workout.

Vocabulary is in `CONTEXT.md` (**Media**). ADR-0006 explains why Media stays on the
device and out of a Backup. Read both first.

## Decisions

- **Media belongs to the Exercise**, not to a Set, Workout or Log. Logs stay immutable
  and media-free.
- **At most one per Exercise.** Adding another replaces it.
- **Photo or video.** Video is capped at 15 s and always plays muted, looping.
- **Camera or library**, through the native picker (`expo-image-picker`).
- **Small on disk.** Photos are resized to 1080 px on the long edge, JPEG ~0.7. Video is
  recorded at medium quality. Every Media has a still thumbnail for lists.
- **Device-only.** A Backup neither contains nor touches Media (ADR-0006). Restoring
  keeps whatever Media the local Exercise has.
- **Changing Media does not change the Exercise's `updatedAt`**, which only arbitrates
  the fields a Backup carries.
- **Native only.** No Media controls or display on web.
- **Text-only surfaces stay text-only.** No Media in the Live Activity or the Android
  notification.
- **Design: variant B ("Tile")** from the prototype (branch `prototype/exercise-media`,
  commit `6d137a8`):
  - Exercise form: a "Media" section under Icon, laid out like the Icon selector row:
    56 px thumbnail (dashed `+` when empty), a label (`Photo` / `Video · 0:12` /
    `No media`), a trash button when present, and an `Add`/`Replace` chip.
  - Workout: a 40 px rounded thumbnail before the Exercise name in the expanded card.
  - Library: the thumbnail fills the 40 px icon tile; the icon is the fallback.
  - Any thumbnail opens a full-screen viewer. Tap anywhere to dismiss; a video shows a
    small play badge on its thumbnail.

## Tickets

| #                                              | Ticket                                   | Blocked by |
| ---------------------------------------------- | ---------------------------------------- | ---------- |
| [01](./issues/01-photo-media-on-the-exercise-form.md) | Photo Media on the Exercise form | None       |
| [02](./issues/02-video-media.md)               | Video Media                              | 01         |
| [03](./issues/03-media-in-library-and-workout.md) | Media in Library rows and the Workout card | 01   |
| [04](./issues/04-media-file-lifecycle.md)      | Media file lifecycle                     | 01         |

## Shape of the work

Ticket 01 is the tracer bullet. It settles the mechanisms the rest reuse: where Media
lives in the schema, where files live on disk, how a Repository writes both, and the
viewer. 02, 03 and 04 can run in parallel after it.

Store the file **name**, not an absolute URI. On iOS the app container path changes
across installs and some updates, so an absolute `file://` path goes stale. Resolve the
name against the documents directory at read time.

## Open at time of writing

- **Stripping audio.** We decided video has no sound. `expo-image-picker` cannot drop the
  audio track, and doing it on device needs a transcoding library. The proposal is to
  keep the audio track in the file, always play muted, and accept ~250 KB per 15 s clip.
  Confirm, or decide that stripping is worth a native dependency.
