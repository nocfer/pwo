/**
 * Saving an Exercise together with its Media. The database write comes first;
 * a file the Exercise no longer references is deleted only once that write has
 * committed, so a failed save leaves the old Media and its file in place.
 *
 * File access is passed in (`removeMediaFiles` from `mediaFiles.ts` on device)
 * so this runs against the in-memory LocalStore in tests.
 */

import type {
  ExerciseInput,
  ExercisesRepository
} from '@/lib/repositories/exercises'
import type { Exercise, ExerciseMedia } from '@/types'

/** Deletes every file a Media references. Best effort: never throws. */
export type RemoveMediaFiles = (media: ExerciseMedia) => void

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

/**
 * Every file in the media folder that belongs to this Media (a video's
 * thumbnail too). Deletion and the start-up sweep both go through this.
 */
export const mediaFileNames = (media: ExerciseMedia): string[] =>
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
  removeFiles: RemoveMediaFiles,
  { id, media, ...input }: ExerciseSave
): Promise<Exercise> {
  // A new Exercise is written with its Media in one transaction, so a failed
  // save leaves nothing behind to block a retry under the same name.
  if (!id) return exercises.create({ ...input, media: media ?? undefined })
  const saved = await exercises.update(id, input)
  if (media === undefined || media?.fileName === saved.media?.fileName) {
    return saved
  }
  const replaced = await exercises.setMedia(saved.id, media)
  if (replaced) removeFiles(replaced)
  return { ...saved, media: media ?? undefined }
}

/** Deletes Exercises, then their Media files once the delete has committed. */
export async function deleteExercises(
  exercises: ExercisesRepository,
  removeFiles: RemoveMediaFiles,
  ids: readonly string[]
): Promise<void> {
  const removed = await exercises.remove(ids)
  removed.forEach(removeFiles)
}

/**
 * Deletes each of `files`, a listing of the media folder, that no Exercise
 * references. Take the listing before any form can open: a photo picked on a
 * form is written there before Save references it, so it must not be listed.
 */
export async function sweepMediaFiles(
  exercises: ExercisesRepository,
  files: readonly string[],
  deleteFile: (fileName: string) => void
): Promise<void> {
  const referenced = new Set(
    (await exercises.list()).flatMap(e =>
      e.media ? mediaFileNames(e.media) : []
    )
  )
  files.filter(name => !referenced.has(name)).forEach(deleteFile)
}
