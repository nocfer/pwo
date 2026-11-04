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

export type RemoveMediaFile = (media: ExerciseMedia) => void

const PHOTO_LONG_EDGE = 1080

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
  if (replaced) {
    try {
      removeFile(replaced)
    } catch {
      // ponytail: a file that won't delete is left behind; ticket 04's
      // start-up sweep removes files no Exercise references.
    }
  }
  return { ...saved, media: media ?? undefined }
}
