import type { WorkoutState } from '@/types/workout'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { STORAGE_KEYS } from '@/lib/storage-keys'
import { useWorkoutPersistence } from '@/hooks/workout/useWorkoutPersistence'

// ---------------------------------------------------------------------------
// Hoisted mocks
// ---------------------------------------------------------------------------

const mockStorage = vi.hoisted(() => ({
  set: vi.fn(),
  getString: vi.fn(),
  remove: vi.fn(),
  contains: vi.fn()
}))

const stateHolder = vi.hoisted(() => ({
  current: null as WorkoutState | null
}))

const effectCbs = vi.hoisted(() => ({
  list: [] as (() => void | (() => void))[]
}))

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

vi.mock('@/lib/mmkv', () => ({
  storage: mockStorage
}))

vi.mock('@/hooks/workout/useWorkoutExecution', () => ({
  useWorkoutExecution: () => ({
    state: stateHolder.current
  })
}))

vi.mock('react', () => ({
  useEffect: (cb: () => void | (() => void)) => {
    effectCbs.list.push(cb)
    cb()
  }
}))

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function createMockState(overrides?: Partial<WorkoutState>): WorkoutState {
  return {
    workoutId: 'test-workout',
    programSlug: 'test-program',
    sessionIndex: 0,
    sessionName: 'Test Session',
    exercises: [
      {
        exerciseId: 'ex1',
        exerciseName: 'Bench Press',
        sets: [{ reps: 8, weight: 135, status: 'active' }]
      }
    ],
    expandedExerciseIndex: 0,
    activeSetIndex: 0,
    restTimer: { isActive: false, startedAt: 0, durationMs: 0 },
    startedAt: Date.now(),
    completedAt: null,
    isCompleted: false,
    ...overrides
  }
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('useWorkoutPersistence', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    stateHolder.current = createMockState()
    effectCbs.list.length = 0
  })

  it('writes initial state to MMKV on mount', () => {
    useWorkoutPersistence()

    expect(mockStorage.set).toHaveBeenCalledWith(
      STORAGE_KEYS.WORKOUT_ACTIVE_STATE,
      JSON.stringify(stateHolder.current)
    )
  })

  it('uses correct storage key for active state', () => {
    useWorkoutPersistence()

    const calls = mockStorage.set.mock.calls
    const activeStateCall = calls.find(
      (c: unknown[]) => c[0] === STORAGE_KEYS.WORKOUT_ACTIVE_STATE
    )
    expect(activeStateCall).toBeDefined()
  })

  it('serializes full WorkoutState as JSON string', () => {
    useWorkoutPersistence()

    const calls = mockStorage.set.mock.calls
    const activeStateCall = calls.find(
      (c: unknown[]) => c[0] === STORAGE_KEYS.WORKOUT_ACTIVE_STATE
    )
    expect(activeStateCall![1]).toBe(JSON.stringify(stateHolder.current))
    const parsed = JSON.parse(activeStateCall![1] as string)
    expect(parsed.workoutId).toBe('test-workout')
    expect(parsed.exercises).toHaveLength(1)
    expect(parsed.isCompleted).toBe(false)
  })

  it('keeps writing a finished Session, and never clears it', () => {
    stateHolder.current = createMockState({
      isCompleted: true,
      completedAt: Date.now()
    })

    useWorkoutPersistence()

    expect(mockStorage.set).toHaveBeenCalledWith(
      STORAGE_KEYS.WORKOUT_ACTIVE_STATE,
      JSON.stringify(stateHolder.current)
    )
    expect(mockStorage.remove).not.toHaveBeenCalled()
  })

  it('writes updated state on subsequent state changes', () => {
    useWorkoutPersistence()
    vi.clearAllMocks()

    const updatedState = createMockState({
      expandedExerciseIndex: 1,
      activeSetIndex: 2
    })
    stateHolder.current = updatedState

    useWorkoutPersistence()

    expect(mockStorage.set).toHaveBeenCalledWith(
      STORAGE_KEYS.WORKOUT_ACTIVE_STATE,
      JSON.stringify(updatedState)
    )
  })
})
