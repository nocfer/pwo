/**
 * Data Context - Global State Management
 *
 * Provides reactive access to app data with automatic updates
 * when data changes anywhere in the app.
 */

import {
  readRepositories,
  useLiveQuery,
  useLocalStoreState
} from '@/context/RepositoryContext'
import { completeSession as recordSession } from '@/lib/completeSession'
import type {
  ExerciseInput,
  ExercisesRepository
} from '@/lib/repositories/exercises'
import type {
  ProgramInput,
  ProgramsRepository
} from '@/lib/repositories/programs'
import {
  importSharedProgram,
  type ShareableProgramData
} from '@/lib/utils/programShare'
import { readPersistedWorkout } from '@/lib/workout-persistence'
import type { Exercise, Program } from '@/types'
import type { WorkoutState } from '@/types/workout'
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo
} from 'react'

// ============================================================================
// Types
// ============================================================================

type LocalStoreData = {
  exercises: Exercise[]
  exercisesLoading: boolean
  programs: Program[]
  programsLoading: boolean
}

type DataContextValue = {
  state: LocalStoreData

  // Actions
  actions: {
    // Writes a finished Session's Log, then clears it from MMKV
    completeSession: (session: WorkoutState) => Promise<void>

    // Exercises CRUD
    upsertExercise: (
      input: ExerciseInput & { id?: string }
    ) => Promise<Exercise>
    deleteExercise: (id: string) => Promise<void>
    deleteExercises: (ids: string[]) => Promise<void>
    // Why deleting these Exercises would be refused, or null
    exerciseRemovalRefusal: (ids: string[]) => Promise<string | null>

    // Programs CRUD
    upsertProgram: (input: ProgramInput & { id?: string }) => Promise<Program>
    importProgram: (shared: ShareableProgramData) => Promise<Program>
    deleteProgram: (id: string) => Promise<void>
    deletePrograms: (ids: string[]) => Promise<void>
  }
}

// ============================================================================
// Context
// ============================================================================

const DataContext = createContext<DataContextValue | null>(null)

const NO_EXERCISES: Exercise[] = []
const NO_PROGRAMS: Program[] = []
const listExercises = (exercises: ExercisesRepository) => exercises.list()
const listPrograms = (programs: ProgramsRepository) => programs.list()

// ============================================================================
// Provider
// ============================================================================

export function DataProvider({ children }: { children: ReactNode }) {
  const localStore = useLocalStoreState()
  const loadedExercises = useLiveQuery(
    localStore.repositories?.exercises ?? null,
    listExercises
  )
  const loadedPrograms = useLiveQuery(
    localStore.repositories?.programs ?? null,
    listPrograms
  )
  const logs = localStore.repositories?.logs ?? null

  // A Session that finished but whose Log never landed (the app died, or the
  // write failed) is still in MMKV. Record it now; a repeat is a no-op.
  useEffect(() => {
    const pending = readPersistedWorkout()
    if (!logs || !pending?.isCompleted) return
    recordSession(logs, pending).catch(error =>
      console.error('[Logs] failed to record a finished Session', error)
    )
  }, [logs])

  const completeSession = useCallback(
    async (session: WorkoutState) =>
      recordSession(readRepositories(localStore).logs, session),
    [localStore]
  )

  const upsertExercise = useCallback(
    ({ id, ...input }: ExerciseInput & { id?: string }) => {
      const repository = readRepositories(localStore).exercises
      return id ? repository.update(id, input) : repository.create(input)
    },
    [localStore]
  )

  const deleteExercises = useCallback(
    (ids: string[]) => readRepositories(localStore).exercises.remove(ids),
    [localStore]
  )

  const exerciseRemovalRefusal = useCallback(
    (ids: string[]) =>
      readRepositories(localStore).exercises.removalRefusal(ids),
    [localStore]
  )

  const deleteExercise = useCallback(
    (id: string) => deleteExercises([id]),
    [deleteExercises]
  )

  const upsertProgram = useCallback(
    ({ id, ...input }: ProgramInput & { id?: string }) => {
      const repository = readRepositories(localStore).programs
      return id ? repository.update(id, input) : repository.create(input)
    },
    [localStore]
  )

  const importProgram = useCallback(
    (shared: ShareableProgramData) =>
      importSharedProgram(readRepositories(localStore), shared),
    [localStore]
  )

  const deletePrograms = useCallback(
    (ids: string[]) => readRepositories(localStore).programs.remove(ids),
    [localStore]
  )

  const deleteProgram = useCallback(
    (id: string) => deletePrograms([id]),
    [deletePrograms]
  )

  const contextValue: DataContextValue = {
    state: {
      exercises: loadedExercises ?? NO_EXERCISES,
      exercisesLoading:
        loadedExercises === undefined && localStore.status !== 'error',
      programs: loadedPrograms ?? NO_PROGRAMS,
      programsLoading:
        loadedPrograms === undefined && localStore.status !== 'error'
    },
    actions: {
      completeSession,
      upsertExercise,
      deleteExercise,
      deleteExercises,
      exerciseRemovalRefusal,
      upsertProgram,
      importProgram,
      deleteProgram,
      deletePrograms
    }
  }

  return (
    <DataContext.Provider value={contextValue}>{children}</DataContext.Provider>
  )
}

// ============================================================================
// Hook
// ============================================================================

export function useDataContext() {
  const context = useContext(DataContext)
  if (!context) {
    throw new Error('useDataContext must be used within a DataProvider')
  }
  return context
}

// Convenience hooks
export function useDataActions() {
  const { actions } = useDataContext()
  return actions
}

/** Exercise id → name, for every Exercise in the LocalStore. */
export function useExerciseNames(): Map<string, string> {
  const { state } = useDataContext()
  return useMemo(
    () => new Map(state.exercises.map(e => [e.id, e.name])),
    [state.exercises]
  )
}

export default DataContext
