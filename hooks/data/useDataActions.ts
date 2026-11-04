import {
  readRepositories,
  useLocalStoreState
} from '@/context/RepositoryContext'
import { completeSession } from '@/lib/completeSession'
import {
  deleteExercises,
  saveExercise,
  type ExerciseSave
} from '@/lib/exerciseMedia'
import { removeMediaFiles } from '@/lib/mediaFiles'
import type {
  ProgramInput,
  ShareableProgramData
} from '@/lib/repositories/programs'
import type { WorkoutState } from '@/types/workout'
import { useMemo } from 'react'

/**
 * The writes screens make. Each reads the Repositories when called, so one
 * made while the LocalStore is opening or failed to open rejects with why.
 */
export function useDataActions() {
  const localStore = useLocalStoreState()
  return useMemo(() => {
    const repositories = () => readRepositories(localStore)
    return {
      /** Writes a finished Session's Log, then clears it from MMKV. */
      completeSession: async (session: WorkoutState) =>
        completeSession(repositories().logs, session),
      /** Saves an Exercise, then its Media when given (null clears it). */
      upsertExercise: async (exercise: ExerciseSave) =>
        saveExercise(repositories().exercises, removeMediaFiles, exercise),
      /** Deletes Exercises, then their Media files. */
      deleteExercise: async (id: string) =>
        deleteExercises(repositories().exercises, removeMediaFiles, [id]),
      deleteExercises: async (ids: string[]) =>
        deleteExercises(repositories().exercises, removeMediaFiles, ids),
      /** Why deleting these Exercises would be refused, or null. */
      exerciseRemovalRefusal: async (ids: string[]) =>
        repositories().exercises.removalRefusal(ids),
      upsertProgram: async ({
        id,
        ...input
      }: ProgramInput & { id?: string }) =>
        id
          ? repositories().programs.update(id, input)
          : repositories().programs.create(input),
      importProgram: async (shared: ShareableProgramData) =>
        repositories().programs.importShared(shared),
      deleteProgram: async (id: string) => repositories().programs.remove([id]),
      deletePrograms: async (ids: string[]) =>
        repositories().programs.remove(ids)
    }
  }, [localStore])
}
