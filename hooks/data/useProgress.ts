/**
 * Progress hooks: thin subscribers to the Progress Repository. Each reads one
 * aggregate and reads it again whenever a Log is appended.
 *
 * `loading` is true until the first read lands. `error` is the LocalStore
 * failing to open, or the read failing; either way there is nothing to wait
 * for, and cards show their error state.
 */

import { useLiveQuery, useLocalStoreState } from '@/context/RepositoryContext'
import type { ProgressRepository } from '@/lib/repositories/progress'
import type { PersonalRecord } from '@/types'
import { useCallback, useMemo } from 'react'

export type {
  AggregatedProgress,
  ConsistencyData,
  ConsistencyLevel,
  DayData,
  ExerciseProgressionData,
  ProgramProgress,
  ProgressionDataPoint,
  ProgressionTrend,
  WeekData
} from '@/lib/repositories/progress'

type Read<T> = (progress: ProgressRepository) => Promise<T>

type Settled<T> = { value: T } | { error: Error }

const nothing = async () => undefined
const NO_EXERCISES: { id: string; name: string }[] = []

/** Reads `read` live; a `null` read is skipped and yields no data. */
export function useProgress<T>(read: Read<T> | null) {
  const { repositories, error: openError } = useLocalStoreState()
  const settledRead = useMemo(
    () =>
      read &&
      ((progress: ProgressRepository): Promise<Settled<T>> =>
        read(progress).then(
          value => ({ value }),
          (cause: unknown) => ({
            error: cause instanceof Error ? cause : new Error(String(cause))
          })
        )),
    [read]
  )
  const result = useLiveQuery(
    settledRead ? (repositories?.progress ?? null) : null,
    settledRead ?? nothing
  )
  const error = openError ?? (result && 'error' in result ? result.error : null)
  return {
    data: result && 'value' in result ? result.value : null,
    loading: Boolean(read) && result === undefined && !error,
    error
  }
}

const readOverview = (progress: ProgressRepository) => progress.overview()
const readWeek = (progress: ProgressRepository) => progress.week()
const readExercisesWithData = (progress: ProgressRepository) =>
  progress.exercisesWithData()

/** Totals, streak and recent Sessions across every Log. */
export function useAllProgress() {
  return useProgress(readOverview)
}

/** This local week's Sessions, time, reps and Volume. */
export function useWeeklyStats() {
  const { data, loading, error } = useProgress(readWeek)
  return { stats: data, loading, error }
}

/** Sessions per day over the last `weeks` weeks, for the heatmap. */
export function useConsistencyData(weeks: number = 12) {
  return useProgress(
    useCallback(
      (progress: ProgressRepository) => progress.consistency(weeks),
      [weeks]
    )
  )
}

/** Sessions completed for one Program, and their time. */
export function useProgramProgress(programId: string | undefined) {
  const read = useCallback(
    (progress: ProgressRepository) => progress.program(programId!),
    [programId]
  )
  return useProgress(programId ? read : null)
}

/** The newest current PRs. */
export function usePRs(limit: number = 10) {
  return useProgress(
    useCallback(
      async (progress: ProgressRepository) =>
        (await progress.prs()).slice(0, limit),
      [limit]
    )
  )
}

/** One Exercise's current PRs. */
export function useExercisePRs(exerciseId: string | null) {
  const read = useCallback(
    (progress: ProgressRepository) =>
      progress.prs({ exerciseIds: [exerciseId!] }),
    [exerciseId]
  )
  return useProgress(exerciseId ? read : null)
}

/**
 * The PRs a Session is judged against: its Exercises' bests from every other
 * Log, so they hold still once the Session's own Log lands.
 */
export function usePRsBefore(sessionId: string, exerciseIds: string[]) {
  const key = exerciseIds.join(',')
  return useProgress(
    useCallback(
      (progress: ProgressRepository) =>
        progress.prs({
          exerciseIds: key ? key.split(',') : [],
          exceptLogId: sessionId
        }),
      [key, sessionId]
    )
  )
}

/** An Exercise's per-day Progression over the last `days` days. */
export function useExerciseProgression(
  exerciseId: string | null,
  days: number = 30
) {
  const read = useCallback(
    (progress: ProgressRepository) => progress.progression(exerciseId!, days),
    [exerciseId, days]
  )
  return useProgress(exerciseId ? read : null)
}

/** Exercises with rep Sets to chart, most recently trained first. */
export function useExercisesWithProgression() {
  const { data, loading } = useProgress(readExercisesWithData)
  return { exercises: data ?? NO_EXERCISES, loading }
}

/** Whether a PR was reached within the last `days` days. */
export function isPRRecent(pr: PersonalRecord, days: number = 7): boolean {
  const cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  return new Date(pr.achievedAt) >= cutoff
}
