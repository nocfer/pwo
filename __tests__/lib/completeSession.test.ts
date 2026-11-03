import { completeSession, recordPendingSession } from '@/lib/completeSession'
import { storage } from '@/lib/mmkv'
import type { LogsRepository } from '@/lib/repositories/logs'
import { STORAGE_KEYS } from '@/lib/storage-keys'
import type { WorkoutState } from '@/types/workout'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../helpers/localStore'

let local: TestLocalStore

beforeEach(async () => {
  local = await createTestLocalStore()
  storage.remove(STORAGE_KEYS.WORKOUT_ACTIVE_STATE)
})

afterEach(async () => {
  await local.close()
})

const logs = () => local.repositories.logs
const persisted = () => storage.getString(STORAGE_KEYS.WORKOUT_ACTIVE_STATE)

const T0 = Date.parse('2026-11-02T10:00:00.000Z')
const minutes = (n: number) => T0 + n * 60_000

const finished = (overrides: Partial<WorkoutState> = {}): WorkoutState => ({
  workoutId: 'session-1',
  programSlug: 'program-1',
  sessionIndex: 1,
  sessionName: 'Leg Day',
  exercises: [
    {
      exerciseId: 'squat',
      exerciseName: 'Squat',
      sets: [
        {
          reps: 5,
          weight: 230,
          confirmedReps: 5,
          confirmedWeight: 225,
          status: 'completed',
          completedAt: minutes(10)
        },
        { reps: 5, weight: 225, status: 'skipped' },
        {
          reps: 12,
          weight: 0,
          confirmedReps: 12,
          confirmedWeight: 0,
          status: 'completed',
          completedAt: minutes(20)
        }
      ]
    },
    {
      exerciseId: 'plank',
      exerciseName: 'Plank',
      sets: [
        {
          reps: 0,
          weight: 0,
          durationSeconds: 60,
          confirmedDurationSeconds: 52,
          status: 'completed',
          completedAt: minutes(30)
        }
      ]
    }
  ],
  expandedExerciseIndex: 1,
  activeSetIndex: 0,
  restTimer: { isActive: false, startedAt: 0, durationMs: 0 },
  startedAt: T0,
  completedAt: minutes(40),
  isCompleted: true,
  ...overrides
})

describe('completeSession', () => {
  it('writes a finished Session as a Log of its completed rep and hold Sets', async () => {
    await completeSession(logs(), finished())

    expect(await logs().list()).toEqual([
      {
        id: 'session-1',
        programId: 'program-1',
        programName: 'Leg Day',
        startedAt: '2026-11-02T10:00:00.000Z',
        completedAt: '2026-11-02T10:40:00.000Z',
        sets: [
          {
            exerciseId: 'squat',
            exerciseName: 'Squat',
            weight: 225,
            reps: 5,
            completedAt: '2026-11-02T10:10:00.000Z'
          },
          {
            exerciseId: 'squat',
            exerciseName: 'Squat',
            weight: 0,
            reps: 12,
            completedAt: '2026-11-02T10:20:00.000Z'
          },
          {
            exerciseId: 'plank',
            exerciseName: 'Plank',
            durationSeconds: 52,
            completedAt: '2026-11-02T10:30:00.000Z'
          }
        ]
      }
    ])
  })

  it('clears the in-flight Session from MMKV once the Log is written', async () => {
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, JSON.stringify(finished()))

    await completeSession(logs(), finished())

    expect(persisted()).toBeUndefined()
  })

  it('keeps the finished Session in MMKV when the write fails, so it can be retried', async () => {
    const failing = {
      append: () => Promise.reject(new Error('disk full'))
    } as unknown as LogsRepository
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, JSON.stringify(finished()))

    await expect(completeSession(failing, finished())).rejects.toThrow(
      'disk full'
    )

    expect(JSON.parse(persisted()!)).toEqual(finished())

    await completeSession(logs(), JSON.parse(persisted()!))
    expect(await logs().list()).toHaveLength(1)
    expect(persisted()).toBeUndefined()
  })

  it('leaves a newer Session in MMKV alone', async () => {
    const next = JSON.stringify(
      finished({ workoutId: 'session-2', isCompleted: false, completedAt: null })
    )
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, next)

    await completeSession(logs(), finished())

    expect(await logs().list()).toHaveLength(1)
    expect(persisted()).toBe(next)
  })

  it('completing the same Session again writes no second Log', async () => {
    await completeSession(logs(), finished())
    await completeSession(logs(), finished())

    expect(await logs().list()).toHaveLength(1)
  })

  it('writes no Log for a Session with no completed Sets, and still clears it', async () => {
    const state = finished()
    const skippedAll = finished({
      exercises: state.exercises.map(exercise => ({
        ...exercise,
        sets: exercise.sets.map(set => ({ ...set, status: 'skipped' as const }))
      }))
    })
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, JSON.stringify(skippedAll))

    await completeSession(logs(), skippedAll)

    expect(await logs().list()).toEqual([])
    expect(persisted()).toBeUndefined()
  })

  it('refuses a Session that is still in flight', async () => {
    await expect(
      completeSession(
        logs(),
        finished({ isCompleted: false, completedAt: null })
      )
    ).rejects.toThrow('finished')

    expect(await logs().list()).toEqual([])
  })
})

describe('recordPendingSession', () => {
  const failing = {
    append: () => Promise.reject(new Error('disk full'))
  } as unknown as LogsRepository

  it('records the finished Session MMKV still holds, then clears it', async () => {
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, JSON.stringify(finished()))

    await recordPendingSession(logs())

    expect((await logs().list()).map(log => log.id)).toEqual(['session-1'])
    expect(persisted()).toBeUndefined()
  })

  it('leaves a Session still in flight alone', async () => {
    const inFlight = JSON.stringify(
      finished({ isCompleted: false, completedAt: null })
    )
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, inFlight)

    await recordPendingSession(logs())

    expect(await logs().list()).toEqual([])
    expect(persisted()).toBe(inFlight)
  })

  it('does nothing when MMKV holds no Session', async () => {
    await recordPendingSession(logs())

    expect(await logs().list()).toEqual([])
  })

  it('fails, keeping the finished Session in MMKV, when the write fails', async () => {
    storage.set(STORAGE_KEYS.WORKOUT_ACTIVE_STATE, JSON.stringify(finished()))

    await expect(recordPendingSession(failing)).rejects.toThrow('disk full')

    expect(JSON.parse(persisted()!)).toEqual(finished())
  })
})
