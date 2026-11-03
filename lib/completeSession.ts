/**
 * The one owner of finishing a Session: turn its finished state into a Log,
 * write it, and only then clear the Session from MMKV. If the write fails the
 * finished state stays in MMKV, to be retried; the Log id is the Session's id,
 * so a retry after a write that did land is a no-op.
 */

import type { LogsRepository } from '@/lib/repositories/logs'
import {
  clearPersistedWorkout,
  readPersistedWorkout
} from '@/lib/workout-persistence'
import type { Log, LogSet } from '@/types'
import type { WorkoutState } from '@/types/workout'

const iso = (epochMs: number) => new Date(epochMs).toISOString()

function toLog(state: WorkoutState, completedAt: number): Log | null {
  const sets: LogSet[] = []
  for (const exercise of state.exercises) {
    for (const set of exercise.sets) {
      if (set.status !== 'completed') continue
      const base = {
        exerciseId: exercise.exerciseId,
        exerciseName: exercise.exerciseName,
        completedAt: iso(set.completedAt ?? completedAt)
      }
      sets.push(
        set.durationSeconds != null
          ? {
              ...base,
              durationSeconds:
                set.confirmedDurationSeconds ?? set.durationSeconds
            }
          : {
              ...base,
              weight: set.confirmedWeight ?? set.weight,
              reps: set.confirmedReps ?? set.reps
            }
      )
    }
  }
  if (!sets.length) return null
  return {
    id: state.workoutId,
    programId: state.programSlug,
    programName: state.sessionName,
    startedAt: iso(state.startedAt),
    completedAt: iso(completedAt),
    sets
  }
}

/** Records a finished Session. A Session with no completed Sets writes no Log. */
export async function completeSession(
  logs: LogsRepository,
  state: WorkoutState
): Promise<void> {
  if (!state.isCompleted || state.completedAt === null) {
    throw new Error('Only a finished Session can be completed')
  }
  const log = toLog(state, state.completedAt)
  if (log) await logs.append(log)
  clearPersistedWorkout(state.workoutId)
}

/**
 * Records the finished Session MMKV still holds, if any: one whose Log never
 * landed. Run before anything can replace it in MMKV; if this rejects, it is
 * still there.
 */
export async function recordPendingSession(
  logs: LogsRepository
): Promise<void> {
  const pending = readPersistedWorkout()
  if (pending?.isCompleted) await completeSession(logs, pending)
}
