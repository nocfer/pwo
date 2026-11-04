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

/** Deletes every file a Media references. Best effort: never throws. */
export type RemoveMediaFile = (media: ExerciseMedia) => void

/**
 * Every file in the media folder that `media` references. Ticket 02 adds a
 * video's thumbnail here; deletion and the sweep both go through this.
 */
export const mediaFileNames = (media: ExerciseMedia): string[] => [
  media.fileName
]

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

/** Deletes Exercises, then their Media files once the delete has committed. */
export async function deleteExercises(
  exercises: ExercisesRepository,
  removeFile: RemoveMediaFile,
  ids: readonly string[]
): Promise<void> {
  const removed = await exercises.remove(ids)
  removed.forEach(removeFile)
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
