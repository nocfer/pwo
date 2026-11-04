/**
 * Saving an Exercise together with its Media. The database write comes first;
 * a file the Exercise no longer references is deleted only once that write has
 * committed, so a failed save leaves the old Media and its file in place.
 *
 * File access is passed in (`removeMediaFile` from `mediaFiles.ts` on device)
 * so this runs against the in-memory LocalStore in tests.
 */

import type {
  ExerciseInput,
  ExercisesRepository
} from '@/lib/repositories/exercises'
import type { Exercise, ExerciseMedia } from '@/types'

/** Deletes a Media's file. Best effort: never throws. */
export type RemoveMediaFile = (media: ExerciseMedia) => void

const PHOTO_LONG_EDGE = 1080

// Used by `mediaFiles.ts`; kept here, free of native modules, so it is tested.
/** The resize bringing a photo's long edge down to 1080 px, or null if it already fits. */
export function photoResize(
  width: number,
  height: number
): { width: number } | { height: number } | null {
  if (Math.max(width, height) <= PHOTO_LONG_EDGE) return null
  return height > width
    ? { height: PHOTO_LONG_EDGE }
    : { width: PHOTO_LONG_EDGE }
}

/** The longest video a Media may be, recorded or picked. */
export const VIDEO_MAX_SECONDS = 15

/**
 * A picked video's length in whole seconds, 'too-long' past 15 s, or undefined
 * when the picker didn't report it. Rounds, so a 15 s recording that runs a
 * frame over still fits.
 */
export function videoSeconds(
  durationMs: number | null | undefined
): number | 'too-long' | undefined {
  if (durationMs == null) return undefined
  const seconds = Math.round(durationMs / 1000)
  return seconds > VIDEO_MAX_SECONDS ? 'too-long' : seconds
}

/**
 * The still shown for a Media in lists: a photo is its own; a video's is a
 * JPEG of the same name next to it (`<uuid>.mov` → `<uuid>.jpg`).
 */
export const thumbnailFileName = (media: ExerciseMedia) =>
  media.fileName.replace(/\.[^.]*$/, '') + '.jpg'

/** Every file in the media folder that belongs to this Media. */
export const mediaFileNames = (media: ExerciseMedia) =>
  media.kind === 'video'
    ? [media.fileName, thumbnailFileName(media)]
    : [media.fileName]

export type ExerciseSave = ExerciseInput & {
  /** Absent for a new Exercise. */
  id?: string
  /** The Media to attach; null clears it, absent leaves it as it is. */
  media?: ExerciseMedia | null
}

export async function saveExercise(
  exercises: ExercisesRepository,
  removeFile: RemoveMediaFile,
  { id, media, ...input }: ExerciseSave
): Promise<Exercise> {
  const saved = id
    ? await exercises.update(id, input)
    : await exercises.create(input)
  if (media === undefined || media?.fileName === saved.media?.fileName) {
    return saved
  }
  const replaced = await exercises.setMedia(saved.id, media)
  if (replaced) removeFile(replaced)
  return { ...saved, media: media ?? undefined }
}
