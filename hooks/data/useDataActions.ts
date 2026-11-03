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
      completeSession: (session: WorkoutState) =>
        completeSession(repositories().logs, session),
      upsertExercise: ({ id, ...input }: ExerciseInput & { id?: string }) =>
        id
          ? repositories().exercises.update(id, input)
          : repositories().exercises.create(input),
      deleteExercise: (id: string) => repositories().exercises.remove([id]),
      deleteExercises: (ids: string[]) => repositories().exercises.remove(ids),
      /** Why deleting these Exercises would be refused, or null. */
      exerciseRemovalRefusal: (ids: string[]) =>
        repositories().exercises.removalRefusal(ids),
      upsertProgram: ({ id, ...input }: ProgramInput & { id?: string }) =>
        id
          ? repositories().programs.update(id, input)
          : repositories().programs.create(input),
      importProgram: (shared: ShareableProgramData) =>
        importSharedProgram(repositories(), shared),
      deleteProgram: (id: string) => repositories().programs.remove([id]),
      deletePrograms: (ids: string[]) => repositories().programs.remove(ids)
    }
  }, [localStore])
}
