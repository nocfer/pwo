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
import {
  APIError,
  createWorkout as apiCreateWorkout,
  deleteWorkout as apiDeleteWorkout,
  updateWorkout as apiUpdateWorkout,
  fetchWorkouts,
  isAPIAvailable,
  recordWorkout
} from '@/lib/api'
import { canSafelyDelete } from '@/lib/dependencyChecker'
import { auth } from '@/lib/firebase'
import { programToWorkoutInput, workoutToProgram } from '@/lib/mappers/workout'
import type {
  ExerciseInput,
  ExercisesRepository
} from '@/lib/repositories/exercises'
import {
  clearQueue,
  enqueue,
  loadQueue,
  pendingEntityIds,
  saveQueue
} from '@/lib/syncQueue'
import { buildWorkoutLog } from '@/lib/utils/sessionBuilder'
import type {
  EnhancedDataActions,
  EnhancedDataState,
  Exercise,
  PendingMutation,
  PersonalRecord,
  Program,
  SyncState
} from '@/types'
import { useNetworkStatus } from '@/hooks/useNetworkStatus'
import type { AccumulatedSet } from '@/types/session'
import { onAuthStateChanged, type User } from 'firebase/auth'
import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef
} from 'react'

// ============================================================================
// Types
// ============================================================================

interface DataState {
  programs: Program[]
  programsLoading: boolean
  lastCompletedSlug: string | null
  lastNewPRs: PersonalRecord[]
  progressVersion: number
  historyVersion: number
  completedVersion: number
}

type ExercisesState = {
  exercises: Exercise[]
  exercisesLoading: boolean
}

type DataAction =
  | { type: 'SET_PROGRAMS'; programs: Program[] }
  | { type: 'SET_PROGRAMS_LOADING'; loading: boolean }
  | { type: 'SET_LAST_COMPLETED_SLUG'; slug: string | null }
  | { type: 'SET_LAST_NEW_PRS'; prs: PersonalRecord[] }
  | { type: 'INCREMENT_PROGRESS_VERSION' }
  | { type: 'INCREMENT_HISTORY_VERSION' }
  | { type: 'INCREMENT_COMPLETED_VERSION' }
  | { type: 'REFRESH_ALL' }
  // Offline / sync
  | { type: 'SET_ONLINE'; isOnline: boolean }
  | { type: 'SET_SYNC_STATE'; syncState: SyncState }
  | { type: 'SET_LAST_SYNC_AT'; at: number | null }
  | { type: 'SET_PENDING_MUTATIONS'; pending: PendingMutation[] }
  // Optimistic local list edits (offline writes)
  | { type: 'UPSERT_PROGRAM_LOCAL'; program: Program }
  | { type: 'REMOVE_PROGRAM_LOCAL'; id: string }

type DataContextValue = {
  state: DataState & ExercisesState & EnhancedDataState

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
    upsertProgram: (
      input: Pick<
        Program,
        | 'id'
        | 'name'
        | 'description'
        | 'blocks'
        | 'initialWarmup'
        | 'defaultRestBetweenExercises'
      > & {
        id?: string
      }
    ) => Promise<Program>
    deleteProgram: (id: string) => Promise<void>
    deletePrograms: (ids: string[]) => Promise<void>
  } & EnhancedDataActions
}

/** Build a temporary id for a Program created while offline. */
function tempId(prefix: string): string {
  return `pending_${prefix}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`
}

function isNetworkError(error: unknown): boolean {
  return (
    error instanceof APIError &&
    (error.code === 'NETWORK_ERROR' || error.code === 'TIMEOUT')
  )
}

// ============================================================================
// Initial State & Reducer
// ============================================================================

export const initialState: DataState & EnhancedDataState = {
  programs: [],
  programsLoading: true,
  lastCompletedSlug: null,
  lastNewPRs: [],
  progressVersion: 0,
  historyVersion: 0,
  completedVersion: 0,
  // Offline / sync
  isOnline: true,
  syncState: 'idle',
  lastSyncAt: null,
  pendingMutations: []
}

export function dataReducer(
  state: DataState & EnhancedDataState,
  action: DataAction
): DataState & EnhancedDataState {
  switch (action.type) {
    case 'SET_PROGRAMS':
      return { ...state, programs: action.programs, programsLoading: false }
    case 'SET_PROGRAMS_LOADING':
      return { ...state, programsLoading: action.loading }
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
    case 'SET_ONLINE':
      return { ...state, isOnline: action.isOnline }
    case 'SET_SYNC_STATE':
      return { ...state, syncState: action.syncState }
    case 'SET_LAST_SYNC_AT':
      return { ...state, lastSyncAt: action.at }
    case 'SET_PENDING_MUTATIONS':
      return { ...state, pendingMutations: action.pending }
    case 'UPSERT_PROGRAM_LOCAL': {
      const exists = state.programs.some(p => p.id === action.program.id)
      const programs = (
        exists
          ? state.programs.map(p =>
              p.id === action.program.id ? action.program : p
            )
          : [...state.programs, action.program]
      ).sort((a, b) => a.name.localeCompare(b.name))
      return { ...state, programs }
    }
    case 'REMOVE_PROGRAM_LOCAL':
      return {
        ...state,
        programs: state.programs.filter(p => p.id !== action.id)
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
const listExercises = (exercises: ExercisesRepository) => exercises.list()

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
  const exercises = loadedExercises ?? NO_EXERCISES

  const programsRef = useRef<Program[]>(state.programs)
  programsRef.current = state.programs

  // Load programs from API on auth state change
  useEffect(() => {
    let mounted = true

    const unsubscribe = onAuthStateChanged(
      auth,
      async (currentUser: User | null) => {
        if (!mounted) return

        if (!currentUser) {
          // Drop another user's queued offline writes so they can't replay
          // into the next account signed in on this device.
          clearQueue()
          dispatch({ type: 'SET_PENDING_MUTATIONS', pending: [] })
          dispatch({ type: 'SET_SYNC_STATE', syncState: 'idle' })
          dispatch({ type: 'SET_PROGRAMS', programs: [] })
          return
        }

        try {
          const workouts = await fetchWorkouts()
          const sorted = workouts
            .map(workoutToProgram)
            .sort((a, b) => a.name.localeCompare(b.name))
          if (mounted) dispatch({ type: 'SET_PROGRAMS', programs: sorted })
        } catch (error) {
          console.error('Failed to load programs from API:', error)
          if (mounted)
            dispatch({ type: 'SET_PROGRAMS_LOADING', loading: false })
          throw error
        }
      }
    )

    return () => {
      mounted = false
      unsubscribe()
    }
  }, [])

  // TODO: lastCompletedSlug will be derived from API data in a future task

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
    ;(async () => {
      const currentUser = auth.currentUser

      if (!currentUser) {
        dispatch({ type: 'SET_PROGRAMS', programs: [] })
        dispatch({ type: 'REFRESH_ALL' })
        return
      }

      const workouts = await fetchWorkouts()
      const sortedPrograms = workouts
        .map(workoutToProgram)
        .sort((a, b) => a.name.localeCompare(b.name))
      dispatch({ type: 'SET_PROGRAMS', programs: sortedPrograms })

      dispatch({ type: 'REFRESH_ALL' })
    })()
  }, [])

  const refreshProgress = useCallback(() => {
    dispatch({ type: 'INCREMENT_PROGRESS_VERSION' })
  }, [])

  const reconcilePrograms = useCallback(async () => {
    let apiPrograms: Program[] = []
    try {
      const workouts = await fetchWorkouts()
      apiPrograms = workouts.map(workoutToProgram)
    } catch (error) {
      console.warn('Failed to fetch programs from API:', error)
    }
    const merged = [
      ...programsRef.current.filter(p => p.source === 'builtin'),
      ...apiPrograms
    ].sort((a, b) => a.name.localeCompare(b.name))
    dispatch({ type: 'SET_PROGRAMS', programs: merged })
  }, [])

  // refreshHistory and refreshCompleted consolidated into refreshProgress

  // ==========================================================================
  // Offline / sync
  // ==========================================================================

  const { isOnline } = useNetworkStatus()
  const isOnlineRef = useRef(isOnline)
  const flushingRef = useRef(false)

  // Replay a single queued Program write against the API. `entityId` is the
  // resolved target (a temp id remapped to its server id once the create has
  // replayed). Returns the server-assigned id for creates so callers can remap
  // followers.
  const replayEntry = useCallback(
    async (
      entry: PendingMutation,
      entityId: string
    ): Promise<string | undefined> => {
      if (entry.op === 'delete') {
        await apiDeleteWorkout(entityId)
        return
      }
      const input = entry.payload as Pick<
        Program,
        | 'name'
        | 'description'
        | 'blocks'
        | 'initialWarmup'
        | 'defaultRestBetweenExercises'
      >
      const now = new Date().toISOString()
      const programForMapper: Program = {
        id: entry.op === 'update' ? entityId : '',
        name: input.name,
        description: input.description,
        blocks: input.blocks,
        initialWarmup: input.initialWarmup,
        defaultRestBetweenExercises: input.defaultRestBetweenExercises,
        source: 'user',
        createdAt: now,
        updatedAt: now
      }
      const workoutInput = programToWorkoutInput(programForMapper)
      if (entry.op === 'create') {
        const apiWorkout = await apiCreateWorkout(workoutInput)
        return workoutToProgram(apiWorkout).id
      }
      await apiUpdateWorkout(entityId, workoutInput)
      return
    },
    []
  )

  // Flush the pending-write queue in FIFO order. Stops on a network error
  // (still offline) and drops poison entries after a retry cap.
  const flushQueue = useCallback(async () => {
    if (flushingRef.current || !isOnlineRef.current || !auth.currentUser) return
    const snapshot = loadQueue()
    if (!snapshot.length) return

    flushingRef.current = true
    dispatch({ type: 'SET_SYNC_STATE', syncState: 'syncing' })
    // Work on an in-memory copy and persist once per step (single stringify,
    // no per-entry re-parse). Temp id → server id so an offline create's later
    // update/delete writes hit the real id, not the (now non-existent) temp id.
    let working = [...snapshot]
    const persist = () => {
      saveQueue(working)
      dispatch({ type: 'SET_PENDING_MUTATIONS', pending: working })
    }
    const idMap = new Map<string, string>()
    try {
      for (const entry of snapshot) {
        const entityId = idMap.get(entry.entityId) ?? entry.entityId
        try {
          const serverId = await replayEntry(entry, entityId)
          working = working.filter(e => e.id !== entry.id)
          if (entry.op === 'create' && serverId && serverId !== entry.entityId) {
            idMap.set(entry.entityId, serverId)
            working = working.map(e =>
              e.entityId === entry.entityId ? { ...e, entityId: serverId } : e
            )
          }
          persist()
        } catch (e) {
          if (isNetworkError(e)) break // still offline — retry on next reconnect
          // Permanent failure: bump retry, drop after the cap so it can't wedge.
          const retryCount = entry.retryCount + 1
          working =
            retryCount >= 5
              ? working.filter(e => e.id !== entry.id)
              : working.map(e => (e.id === entry.id ? { ...e, retryCount } : e))
          persist()
        }
      }
    } finally {
      flushingRef.current = false
    }

    if (working.length) {
      dispatch({ type: 'SET_SYNC_STATE', syncState: 'error' })
    } else {
      dispatch({ type: 'SET_SYNC_STATE', syncState: 'idle' })
      dispatch({ type: 'SET_LAST_SYNC_AT', at: Date.now() })
    }
    // Reconcile optimistic local state (e.g. temp ids → server ids) if anything synced.
    if (working.length !== snapshot.length) {
      refreshAll()
    }
  }, [replayEntry, refreshAll])

  const retrySync = useCallback(() => {
    flushQueue()
  }, [flushQueue])

  // Shared optimistic-write control flow for the CRUD mutations: when known
  // offline, or when the online attempt fails with a network error, apply the
  // optimistic change + enqueue and return the optimistic value; otherwise run
  // the online path. Non-network errors (validation/permission) still throw.
  const withOfflineFallback = useCallback(
    async <T,>(
      queueOffline: () => void,
      online: () => Promise<T>,
      offlineResult: T
    ): Promise<T> => {
      if (!isOnlineRef.current) {
        queueOffline()
        return offlineResult
      }
      try {
        return await online()
      } catch (e) {
        if (isNetworkError(e)) {
          queueOffline()
          return offlineResult
        }
        throw e
      }
    },
    []
  )

  // Hydrate the queue once on mount.
  useEffect(() => {
    const q = loadQueue()
    if (q.length) dispatch({ type: 'SET_PENDING_MUTATIONS', pending: q })
  }, [])

  // Track connectivity; flush whatever is queued when we come back online.
  useEffect(() => {
    isOnlineRef.current = isOnline
    dispatch({ type: 'SET_ONLINE', isOnline })
    if (isOnline) flushQueue()
  }, [isOnline, flushQueue])

  const upsertExercise = useCallback(
    ({ id, ...input }: ExerciseInput & { id?: string }) => {
      const repository = readRepositories(localStore).exercises
      return id ? repository.update(id, input) : repository.create(input)
    },
    [localStore]
  )

  const deleteExercises = useCallback(
    async (ids: string[]) => {
      for (const id of ids) {
        const dependencies = canSafelyDelete('exercises', id, state.programs)
        if (!dependencies.canDelete) {
          throw new Error(
            `Cannot delete exercise: ${dependencies.warnings.join('; ')}`
          )
        }
      }
      await readRepositories(localStore).exercises.remove(ids)
    },
    [localStore, state.programs]
  )

  const deleteExercise = useCallback(
    (id: string) => deleteExercises([id]),
    [deleteExercises]
  )

  const upsertProgram = useCallback(
    async (
      input: Pick<
        Program,
        | 'id'
        | 'name'
        | 'description'
        | 'blocks'
        | 'initialWarmup'
        | 'defaultRestBetweenExercises'
      > & {
        id?: string
      }
    ) => {
      const id = input.id
      if (id) {
        const existing = state.programs.find(p => p.id === id)
        if (existing?.source === 'builtin') {
          throw new Error('Built-in programs cannot be edited.')
        }
      }

      const currentUser = auth.currentUser
      if (!currentUser || !isAPIAvailable()) {
        // No local storage fallback — API is the sole source of truth for user programs
        throw new Error(
          'Cannot save program: user is not authenticated or API is unavailable.'
        )
      }

      // Optimistic copy used for offline writes (and as the offline return value).
      const existing = id ? state.programs.find(p => p.id === id) : undefined
      const effectiveId = id ?? tempId('prog')
      const optimistic: Program = {
        id: effectiveId,
        name: input.name,
        description: input.description,
        blocks: input.blocks,
        initialWarmup: input.initialWarmup,
        defaultRestBetweenExercises: input.defaultRestBetweenExercises,
        source: 'user',
        createdAt: existing?.createdAt ?? new Date().toISOString(),
        updatedAt: new Date().toISOString()
      }

      const queueOffline = () => {
        dispatch({ type: 'UPSERT_PROGRAM_LOCAL', program: optimistic })
        dispatch({
          type: 'SET_PENDING_MUTATIONS',
          pending: enqueue({
            entity: 'program',
            op: id ? 'update' : 'create',
            entityId: effectiveId,
            payload: {
              name: input.name,
              description: input.description,
              blocks: input.blocks,
              initialWarmup: input.initialWarmup,
              defaultRestBetweenExercises: input.defaultRestBetweenExercises
            }
          })
        })
      }

      return withOfflineFallback(
        queueOffline,
        async () => {
          const programForMapper: Program = {
            ...optimistic,
            id: id ?? ''
          }
          const workoutInput = programToWorkoutInput(programForMapper)

          let saved: Program
          if (id) {
            const apiWorkout = await apiUpdateWorkout(id, workoutInput)
            saved = workoutToProgram(apiWorkout)
            console.debug('Program updated via API:', saved.id)
          } else {
            const apiWorkout = await apiCreateWorkout(workoutInput)
            saved = workoutToProgram(apiWorkout)
            console.debug('Program created via API:', saved.id)
          }

          // Re-fetch all programs from API to ensure consistency
          await reconcilePrograms()

          return saved
        },
        optimistic
      )
    },
    [state.programs, withOfflineFallback, reconcilePrograms]
  )

  const deleteProgram = useCallback(
    async (id: string) => {
      const existing = state.programs.find(p => p.id === id)
      if (!existing) return
      if (existing.source === 'builtin') {
        throw new Error('Built-in programs cannot be deleted.')
      }

      const currentUser = auth.currentUser
      if (!currentUser || !isAPIAvailable()) {
        // No local storage fallback — API is the sole source of truth for user programs
        throw new Error(
          'Cannot delete program: user is not authenticated or API is unavailable.'
        )
      }

      const queueOffline = () => {
        dispatch({ type: 'REMOVE_PROGRAM_LOCAL', id })
        dispatch({
          type: 'SET_PENDING_MUTATIONS',
          pending: enqueue({
            entity: 'program',
            op: 'delete',
            entityId: id
          })
        })
      }

      await withOfflineFallback(
        queueOffline,
        async () => {
          // Delete via API — errors propagate to the caller
          await apiDeleteWorkout(id)
          // Re-fetch all programs from API to ensure consistency
          await reconcilePrograms()
        },
        undefined
      )
    },
    [state.programs, withOfflineFallback, reconcilePrograms]
  )

  // Bulk delete — one reconcile for the whole set instead of one per item
  // (the per-item delete actions each refetch the full list). Items deleted
  // online are reconciled from the server; items that go offline are removed
  // optimistically and queued, then re-hidden after the reconcile refetch.
  const deletePrograms = useCallback(
    async (ids: string[]) => {
      if (!ids.length) return
      if (!auth.currentUser || !isAPIAvailable()) {
        throw new Error(
          'Cannot delete: user is not authenticated or API is unavailable.'
        )
      }

      const removeLocal = (id: string) =>
        dispatch({ type: 'REMOVE_PROGRAM_LOCAL', id })

      const queuedIds: string[] = []
      let deletedOnline = false

      for (const id of ids) {
        // Validate per item (mirrors the single-delete guards).
        const existing = state.programs.find(p => p.id === id)
        if (!existing) continue
        if (existing.source === 'builtin') {
          throw new Error('Built-in programs cannot be deleted.')
        }

        const queueOffline = () => {
          removeLocal(id)
          dispatch({
            type: 'SET_PENDING_MUTATIONS',
            pending: enqueue({ entity: 'program', op: 'delete', entityId: id })
          })
          queuedIds.push(id)
        }

        if (!isOnlineRef.current) {
          queueOffline()
          continue
        }
        try {
          await apiDeleteWorkout(id)
          deletedOnline = true
        } catch (e) {
          if (isNetworkError(e)) queueOffline()
          else throw e
        }
      }

      // A single reconcile for the whole batch; re-hide anything still queued
      // (the reconcile refetch would otherwise resurface it).
      if (deletedOnline) {
        await reconcilePrograms()
        queuedIds.forEach(removeLocal)
      }
    },
    [state.programs, reconcilePrograms]
  )

  const contextValue: DataContextValue = {
    state: {
      ...state,
      exercises,
      exercisesLoading:
        loadedExercises === undefined && localStore.status !== 'error'
    },
    actions: {
      completeSession,
      refreshAll,
      refreshProgress,
      upsertExercise,
      deleteExercise,
      deleteExercises,
      upsertProgram,
      deleteProgram,
      deletePrograms,
      retrySync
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
    () => pendingEntityIds(state.pendingMutations),
    [state.pendingMutations]
  )
}

export default DataContext
