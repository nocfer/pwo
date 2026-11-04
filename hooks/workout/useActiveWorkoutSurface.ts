/**
 * useActiveWorkoutSurface — cross-app selector for the global active-workout
 * surfaces (mini-bar, and later the iOS Live Activity / Android notification).
 *
 * The WorkoutExecutionProvider is scoped to the session route, so screens
 * outside it (e.g. the tab navigator) cannot read that React context. The
 * session persists WorkoutState to MMKV on every change, so MMKV is the shared
 * source of truth here: we read it reactively and, for +15s / Skip, apply the
 * existing pure workoutReducer to the persisted state and write it back — no
 * new reducer cases, no dependency on the provider being mounted.
 */

import { selectActiveWorkout, workoutProgress } from '@/lib/activeWorkout'
import { storage } from '@/lib/mmkv'
import { STORAGE_KEYS } from '@/lib/storage-keys'
import { readPersistedWorkout } from '@/lib/workout-persistence'
import { workoutReducer } from '@/context/workoutReducer'
import { consumePendingRestAction } from '@/modules/live-activity'
import type { WorkoutAction, WorkoutState } from '@/types/workout'
import { useFocusEffect, useRouter } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { AppState } from 'react-native'

export type ActiveWorkoutSurface = {
  /** Mini-bar is "resting" (cyan ring) when a rest timer is live, else "in progress" (lime). */
  variant: 'resting' | 'inProgress'
  programSlug: string
  sessionIndex: number
  sessionName: string
  exerciseName: string
  /** 1-based index of the active set within its exercise. */
  setNumber: number
  setCount: number
  /** Overall completed/total across the whole workout, 0..1. */
  progress: number
  /** Live rest countdown (resting variant). */
  remainingMs: number
  durationMs: number
  /** Live elapsed since workout start (in-progress variant). */
  elapsedMs: number
}

export type UseActiveWorkoutSurfaceReturn = {
  /** Null when no surface should be shown (no workout, completed, or invalid). */
  surface: ActiveWorkoutSurface | null
  extendRest: () => void
  skipRest: () => void
  openSession: () => void
}

function buildSurface(
  state: WorkoutState,
  now: number
): ActiveWorkoutSurface | null {
  const active = selectActiveWorkout(state, now)
  if (!active) return null

  return {
    variant: active.isResting ? 'resting' : 'inProgress',
    programSlug: state.programSlug,
    sessionIndex: state.sessionIndex,
    sessionName: state.sessionName,
    exerciseName: active.exercise.exerciseName,
    setNumber: active.setNumber,
    setCount: active.setCount,
    progress: workoutProgress(state),
    remainingMs: active.isResting ? Math.max(0, active.restEndsAtMs - now) : 0,
    durationMs: state.restTimer.durationMs,
    elapsedMs: Math.max(0, now - state.startedAt)
  }
}

/** Apply a pure reducer action to the persisted workout and write it back. */
function mutatePersisted(action: WorkoutAction): void {
  const state = readPersistedWorkout()
  if (!state) return
  const next = workoutReducer(state, action)
  if (next === state) return
  storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, JSON.stringify(next))
}

export function useActiveWorkoutSurface(): UseActiveWorkoutSurfaceReturn {
  const router = useRouter()
  const [state, setState] = useState<WorkoutState | null>(() =>
    readPersistedWorkout()
  )
  // A 1s tick drives the live countdown / elapsed without re-reading storage.
  const [now, setNow] = useState(() => Date.now())

  const refresh = useCallback(() => {
    setState(readPersistedWorkout())
    setNow(Date.now())
  }, [])

  // Refresh whenever the persisted workout changes (the session writes on every
  // reducer step; our own +15s / Skip writes land here too).
  useEffect(() => {
    const listener = storage.addOnValueChangedListener(key => {
      if (key === STORAGE_KEYS.WORKOUT_ACTIVE_STATE) refresh()
    })
    return () => listener.remove()
  }, [refresh])

  // Re-read on focus (a workout may have started/ended on another screen).
  useFocusEffect(refresh)

  // Tick once per second only while a workout exists, to advance the clocks.
  const hasWorkout = state != null && !state.isCompleted
  useEffect(() => {
    if (!hasWorkout) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [hasWorkout])

  const extendRest = useCallback(() => {
    mutatePersisted({ type: 'EXTEND_REST', now: Date.now() })
  }, [])

  const skipRest = useCallback(() => {
    mutatePersisted({ type: 'DISMISS_REST_TIMER' })
  }, [])

  // Reconcile actions taken from the lock screen / Dynamic Island / notification
  // while backgrounded: drain the queued +15s / Skip and apply it to persisted
  // state (no-op when the native module is absent).
  useEffect(() => {
    const apply = () => {
      const action = consumePendingRestAction()
      if (action === 'extend') extendRest()
      else if (action === 'skip') skipRest()
    }
    apply() // also handle the case where we mount already-foregrounded
    const sub = AppState.addEventListener('change', next => {
      if (next === 'active') apply()
    })
    return () => sub.remove()
  }, [extendRest, skipRest])

  // Derived each render: `now` ticks every second while a workout is live, so
  // this is recomputed anyway. It is a render value, not a ref.
  const surface = state && !state.isCompleted ? buildSurface(state, now) : null

  const openSession = useCallback(() => {
    if (!surface) return
    router.push(
      `/programs/${surface.programSlug}/session/${surface.sessionIndex}`
    )
  }, [router, surface])

  return {
    surface,
    extendRest,
    skipRest,
    openSession
  }
}
