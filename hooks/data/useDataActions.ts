import {
  readRepositories,
  useLocalStoreState
} from '@/context/RepositoryContext'
import { completeSession } from '@/lib/completeSession'
import type { ExerciseInput } from '@/lib/repositories/exercises'
import type { ProgramInput } from '@/lib/repositories/programs'
import {
  importSharedProgram,
  type ShareableProgramData
} from '@/lib/utils/programShare'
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
      upsertExercise: async ({
        id,
        ...input
      }: ExerciseInput & { id?: string }) =>
        id
          ? repositories().exercises.update(id, input)
          : repositories().exercises.create(input),
      deleteExercise: async (id: string) =>
        repositories().exercises.remove([id]),
      deleteExercises: async (ids: string[]) =>
        repositories().exercises.remove(ids),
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
        importSharedProgram(repositories(), shared),
      deleteProgram: async (id: string) => repositories().programs.remove([id]),
      deletePrograms: async (ids: string[]) =>
        repositories().programs.remove(ids)
    }
  }, [localStore])
}
