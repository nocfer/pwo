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
import { recordWorkout } from '@/lib/api'
import type {
  ExerciseInput,
  ExercisesRepository
} from '@/lib/repositories/exercises'
import type {
  ProgramInput,
  ProgramsRepository
} from '@/lib/repositories/programs'
import { buildWorkoutLog } from '@/lib/utils/sessionBuilder'
import {
  importSharedProgram,
  type ShareableProgramData
} from '@/lib/utils/programShare'
import type {
  EnhancedDataActions,
  EnhancedDataState,
  Exercise,
  PersonalRecord,
  Program
} from '@/types'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import type { AccumulatedSet } from '@/types/session'
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useReducer
} from 'react'

// ============================================================================
// Types
// ============================================================================

interface DataState {
  lastCompletedSlug: string | null
  lastNewPRs: PersonalRecord[]
  progressVersion: number
  historyVersion: number
  completedVersion: number
}

type LocalStoreData = {
  exercises: Exercise[]
  exercisesLoading: boolean
  programs: Program[]
  programsLoading: boolean
}

type DataAction =
  | { type: 'SET_LAST_COMPLETED_SLUG'; slug: string | null }
  | { type: 'SET_LAST_NEW_PRS'; prs: PersonalRecord[] }
  | { type: 'INCREMENT_PROGRESS_VERSION' }
  | { type: 'INCREMENT_HISTORY_VERSION' }
  | { type: 'INCREMENT_COMPLETED_VERSION' }
  | { type: 'REFRESH_ALL' }

type DataContextValue = {
  state: DataState & LocalStoreData & EnhancedDataState

  // Actions
  actions: {
    // Session completion flow - call this when a session is completed
    completeSession: (
      slug: string,
      sessionIndex: number,
      summary: string,
      timeSpentSeconds: number,
      accumulatedSets: AccumulatedSet[]
    ) => Promise<void>

    // Refresh data
    refreshAll: () => void
    refreshProgress: () => void

    // Exercises CRUD
    upsertExercise: (
      input: ExerciseInput & { id?: string }
    ) => Promise<Exercise>
    deleteExercise: (id: string) => Promise<void>
    deleteExercises: (ids: string[]) => Promise<void>

    // Programs CRUD
    upsertProgram: (input: ProgramInput & { id?: string }) => Promise<Program>
    importProgram: (shared: ShareableProgramData) => Promise<Program>
    deleteProgram: (id: string) => Promise<void>
    deletePrograms: (ids: string[]) => Promise<void>
  } & EnhancedDataActions
}

// ============================================================================
// Initial State & Reducer
// ============================================================================

export const initialState: DataState = {
  lastCompletedSlug: null,
  lastNewPRs: [],
  progressVersion: 0,
  historyVersion: 0,
  completedVersion: 0
}

export function dataReducer(state: DataState, action: DataAction): DataState {
  switch (action.type) {
    case 'SET_LAST_COMPLETED_SLUG':
      return { ...state, lastCompletedSlug: action.slug }
    case 'SET_LAST_NEW_PRS':
      return { ...state, lastNewPRs: action.prs }
    case 'INCREMENT_PROGRESS_VERSION':
      return { ...state, progressVersion: state.progressVersion + 1 }
    case 'INCREMENT_HISTORY_VERSION':
      return { ...state, historyVersion: state.historyVersion + 1 }
    case 'INCREMENT_COMPLETED_VERSION':
      return { ...state, completedVersion: state.completedVersion + 1 }
    case 'REFRESH_ALL':
      return {
        ...state,
        progressVersion: state.progressVersion + 1,
        historyVersion: state.historyVersion + 1,
        completedVersion: state.completedVersion + 1
      }
    default:
      return state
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
  const [state, dispatch] = useReducer(dataReducer, initialState)
  const localStore = useLocalStoreState()
  const loadedExercises = useLiveQuery(
    localStore.repositories?.exercises ?? null,
    listExercises
  )
  const loadedPrograms = useLiveQuery(
    localStore.repositories?.programs ?? null,
    listPrograms
  )
  const { isOnline } = useNetworkStatus()

  // Actions
  const completeSession = useCallback(
    async (
      slug: string,
      _sessionIndex: number,
      _summary: string,
      timeSpentSeconds: number,
      accumulatedSets: AccumulatedSet[]
    ) => {
      const completedAt = new Date().toISOString()

      // Build WorkoutLogInput from accumulated sets
      const workoutLogInput = buildWorkoutLog(
        slug,
        completedAt,
        Math.max(1, Math.round(timeSpentSeconds)),
        accumulatedSets
      )

      // POST workout data to API — errors propagate to caller
      const response = await recordWorkout(workoutLogInput)

      // Transform NewPREntry to PersonalRecord format
      const personalRecords: PersonalRecord[] = response.newPRs.map(
        (pr, index) => ({
          id: `pr_${Date.now()}_${index}`,
          exerciseId: pr.exerciseId,
          type: pr.type,
          value: pr.value,
          achievedAt: completedAt,
          details: {
            weight: undefined,
            reps: undefined
          }
        })
      )

      // Store new PRs from response for UI display
      dispatch({ type: 'SET_LAST_NEW_PRS', prs: personalRecords })

      // Mark this program as last completed
      dispatch({ type: 'SET_LAST_COMPLETED_SLUG', slug })

      // Increment progressVersion so dependent hooks re-fetch
      dispatch({ type: 'INCREMENT_PROGRESS_VERSION' })
    },
    []
  )

  // recordEvent, saveSessionState, loadSessionState removed — session data is now accumulated in-memory

  const refreshAll = useCallback(() => {
    dispatch({ type: 'REFRESH_ALL' })
  }, [])

  const refreshProgress = useCallback(() => {
    dispatch({ type: 'INCREMENT_PROGRESS_VERSION' })
  }, [])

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
      ...state,
      exercises: loadedExercises ?? NO_EXERCISES,
      exercisesLoading:
        loadedExercises === undefined && localStore.status !== 'error',
      programs: loadedPrograms ?? NO_PROGRAMS,
      programsLoading:
        loadedPrograms === undefined && localStore.status !== 'error',
      isOnline,
      syncState: 'idle',
      lastSyncAt: null,
      pendingMutations: []
    },
    actions: {
      completeSession,
      refreshAll,
      refreshProgress,
      upsertExercise,
      deleteExercise,
      deleteExercises,
      upsertProgram,
      importProgram,
      deleteProgram,
      deletePrograms,
      retrySync: () => undefined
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

export function useRefreshVersions() {
  const { state } = useDataContext()
  return {
    progressVersion: state.progressVersion,
    historyVersion: state.historyVersion,
    completedVersion: state.completedVersion
  }
}

/**
 * Offline / sync status for indicators (offline banner, sync chip).
 */
export function useSyncStatus() {
  const { state, actions } = useDataContext()
  return {
    isOnline: state.isOnline,
    syncState: state.syncState,
    lastSyncAt: state.lastSyncAt,
    pendingCount: state.pendingMutations.length,
    retrySync: actions.retrySync
  }
}

/**
 * Set of entity ids with a queued offline write, for per-item "pending" dots.
 */
export function usePendingIds(): Set<string> {
  const { state } = useDataContext()
  return useMemo(
    () => new Set(state.pendingMutations.map(e => e.entityId)),
    [state.pendingMutations]
  )
}

export default DataContext
