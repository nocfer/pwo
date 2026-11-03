/**
 * Progress: every aggregate the app shows (PRs, Volume, Consistency,
 * Progression, per-Program progress, set prefill), derived from Logs. Nothing
 * is stored; each read recomputes from the LocalStore, and readers re-read on
 * the Logs change signal.
 *
 * SQL selects through the indexes and does the per-Log and per-Exercise sums.
 * Anything calendar-shaped (local days, Monday weeks, streaks) is TypeScript
 * over those rows, so day boundaries follow the device's local time.
 */

import type { Driver } from '@/lib/db/driver'
import type { LogsRepository } from '@/lib/repositories/logs'
import { addDays, formatLocalDate, getWeekStart } from '@/lib/utils/date'
import type { PersonalRecord, PersonalRecordType, WeeklyStats } from '@/types'
import type { PrefillMap } from '@/types/workout'

const DAY_MS = 86_400_000
const RECENT_SESSIONS = 20

type SummaryRow = {
  program_id: string
  started_at: string
  completed_at: string
  reps: number
  volume: number
}

export type AggregatedProgress = {
  totalWorkoutsCompleted: number
  totalTimeSpentSeconds: number
  totalRepsCompleted: number
  activePrograms: number
  currentStreak: number
  recentActivity: { programId: string; completedAt: string }[]
}

export type ConsistencyLevel = 0 | 1 | 2 | 3

export type DayData = {
  date: string
  workoutCount: number
  level: ConsistencyLevel
  isToday: boolean
  isFuture: boolean
}

export type WeekData = { weekNumber: number; days: DayData[] }

export type ConsistencyData = {
  weeks: WeekData[]
  totalWorkouts: number
  activeDays: number
}

export type ProgramProgress = {
  sessionsCompleted: number
  timeSpentSeconds: number
}

type SetRow = {
  exercise_id: string
  exercise_name: string
  weight: number | null
  reps: number | null
  duration_seconds: number | null
  completed_at: string
}

/** Tie order for PRs reached by the same Set. */
const KINDS: PersonalRecordType[] = [
  'max_weight',
  'estimated_1rm',
  'max_volume',
  'max_reps',
  'max_duration'
]

/**
 * What one Set scores toward each kind of PR. A hold only scores its
 * duration. A bodyweight Set (weight 0) only scores reps. The estimated 1RM
 * is Epley's, weight × (1 + reps / 30), to one decimal.
 */
function scores(set: SetRow): [PersonalRecordType, number][] {
  if (set.duration_seconds !== null)
    return [['max_duration', set.duration_seconds]]
  const weight = set.weight ?? 0
  const reps = set.reps ?? 0
  const result: [PersonalRecordType, number][] = [['max_reps', reps]]
  if (weight > 0) {
    result.push(['max_weight', weight], ['max_volume', weight * reps])
    if (reps > 0) {
      result.push([
        'estimated_1rm',
        Math.round(weight * (1 + reps / 30) * 10) / 10
      ])
    }
  }
  return result
}

export type PRFilter = {
  /** Only these Exercises. */
  exerciseIds?: string[]
  /** Leave out this Log, e.g. the Session whose PRs are being judged. */
  exceptLogId?: string
}

export type ProgressionDataPoint = {
  date: string
  reps: number
  maxWeight?: number
  volume?: number
}

export type ProgressionTrend = {
  direction: 'up' | 'down' | 'stable'
  percentChange: number
}

export type ExerciseProgressionData = {
  dataPoints: ProgressionDataPoint[]
  trend: ProgressionTrend
  hasWeightData: boolean
}

/**
 * The second half of the points' average against the first half's, on top
 * weight when there is any and on reps otherwise. Within ±5% is stable.
 */
function trendOf(
  points: ProgressionDataPoint[],
  useWeight: boolean
): ProgressionTrend {
  if (points.length < 2) return { direction: 'stable', percentChange: 0 }
  const value = (point: ProgressionDataPoint) =>
    useWeight && point.maxWeight !== undefined ? point.maxWeight : point.reps
  const average = (half: ProgressionDataPoint[]) =>
    half.reduce((total, point) => total + value(point), 0) / half.length
  const midpoint = Math.floor(points.length / 2)
  const first = average(points.slice(0, midpoint))
  const second = average(points.slice(midpoint))
  const percentChange = first > 0 ? ((second - first) / first) * 100 : 0
  return {
    direction:
      percentChange > 5 ? 'up' : percentChange < -5 ? 'down' : 'stable',
    percentChange: Math.round(percentChange * 10) / 10
  }
}

type SummaryFilter = { from?: Date; to?: Date; programId?: string }

function consistencyLevel(count: number): ConsistencyLevel {
  if (count === 0) return 0
  if (count === 1) return 1
  if (count <= 3) return 2
  return 3
}

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate())

/** `?, ?, …`, one placeholder per value. */
const placeholders = (values: unknown[]) => values.map(() => '?').join(', ')

/** How long a Logged Session took. */
const duration = (row: SummaryRow) =>
  Math.round((Date.parse(row.completed_at) - Date.parse(row.started_at)) / 1000)

/**
 * Consecutive local days with a Session, counting back from today or, if
 * today has none yet, from yesterday.
 */
function streak(rows: SummaryRow[], now: Date): number {
  const days = new Set(rows.map(row => formatLocalDate(row.completed_at)))
  let day = days.has(formatLocalDate(now)) ? now : addDays(now, -1)
  let count = 0
  while (days.has(formatLocalDate(day))) {
    count++
    day = addDays(day, -1)
  }
  return count
}

const sum = (rows: SummaryRow[], value: (row: SummaryRow) => number) =>
  rows.reduce((total, row) => total + value(row), 0)

export function createProgressRepository(
  driver: Driver,
  logs: Pick<LogsRepository, 'subscribe'>
) {
  /**
   * One row per Log completed in [from, to), newest first, with its rep and
   * Volume totals.
   */
  const summaries = ({ from, to, programId }: SummaryFilter = {}) => {
    const until = to?.toISOString() ?? null
    const program = programId ?? null
    return driver.query<SummaryRow>(
      `SELECT l.program_id, l.started_at, l.completed_at,
         TOTAL(s.reps) AS reps, TOTAL(s.weight * s.reps) AS volume
       FROM logs l JOIN log_sets s ON s.log_id = l.id
       WHERE l.completed_at >= ? AND (? IS NULL OR l.completed_at < ?)
         AND (? IS NULL OR l.program_id = ?)
       GROUP BY l.id
       ORDER BY l.completed_at DESC`,
      [from?.toISOString() ?? '', until, until, program, program]
    )
  }

  return {
    subscribe: logs.subscribe,

    async overview(now = new Date()): Promise<AggregatedProgress> {
      const rows = await summaries()
      const monthAgo = new Date(now.getTime() - 30 * DAY_MS).toISOString()
      return {
        totalWorkoutsCompleted: rows.length,
        totalTimeSpentSeconds: sum(rows, duration),
        totalRepsCompleted: sum(rows, row => row.reps),
        activePrograms: new Set(
          rows
            .filter(row => row.completed_at >= monthAgo)
            .map(row => row.program_id)
        ).size,
        currentStreak: streak(rows, now),
        recentActivity: rows.slice(0, RECENT_SESSIONS).map(row => ({
          programId: row.program_id,
          completedAt: row.completed_at
        }))
      }
    },

    /** The local Monday-to-Sunday week containing `now`. */
    async week(now = new Date()): Promise<WeeklyStats> {
      const start = getWeekStart(now)
      const rows = await summaries({ from: start, to: addDays(start, 7) })
      return {
        weekStart: formatLocalDate(start),
        weekEnd: formatLocalDate(addDays(start, 6)),
        workoutsCompleted: rows.length,
        totalTimeSeconds: sum(rows, duration),
        totalVolume: sum(rows, row => row.volume)
      }
    },

    /** Sessions per local day over the last `weeks` weeks, this week last. */
    async consistency(
      weeks: number,
      now = new Date()
    ): Promise<ConsistencyData> {
      const start = addDays(getWeekStart(now), -7 * (weeks - 1))
      const counts = new Map<string, number>()
      for (const row of await summaries({ from: start })) {
        const day = formatLocalDate(row.completed_at)
        counts.set(day, (counts.get(day) ?? 0) + 1)
      }
      const today = formatLocalDate(now)
      const result: ConsistencyData = {
        weeks: [],
        totalWorkouts: 0,
        activeDays: 0
      }
      for (let w = 0; w < weeks; w++) {
        const days = Array.from({ length: 7 }, (_, d): DayData => {
          const date = formatLocalDate(addDays(start, w * 7 + d))
          const workoutCount = counts.get(date) ?? 0
          return {
            date,
            workoutCount,
            level: consistencyLevel(workoutCount),
            isToday: date === today,
            isFuture: date > today
          }
        })
        result.weeks.push({ weekNumber: w + 1, days })
      }
      for (const count of counts.values()) {
        result.totalWorkouts += count
        result.activeDays++
      }
      return result
    },

    /**
     * The current PR of each kind for each Exercise, newest first. A PR is
     * reached by the first Set that beats every earlier one; a later tie
     * doesn't move it.
     */
    async prs({ exerciseIds, exceptLogId }: PRFilter = {}): Promise<
      PersonalRecord[]
    > {
      const only = exerciseIds
        ? `AND exercise_id IN (${placeholders(exerciseIds)})`
        : ''
      const sets = await driver.query<SetRow>(
        `SELECT exercise_id, exercise_name, weight, reps, duration_seconds,
           completed_at
         FROM log_sets
         WHERE log_id IS NOT ? ${only}
         ORDER BY exercise_id, completed_at, log_id, position`,
        [exceptLogId ?? null, ...(exerciseIds ?? [])]
      )
      const best = new Map<string, PersonalRecord>()
      const names = new Map<string, string>()
      for (const set of sets) {
        names.set(set.exercise_id, set.exercise_name)
        for (const [type, value] of scores(set)) {
          const id = `${set.exercise_id}:${type}`
          if (value <= (best.get(id)?.value ?? 0)) continue
          best.set(id, {
            id,
            exerciseId: set.exercise_id,
            exerciseName: '',
            type,
            value,
            achievedAt: set.completed_at,
            ...(type === 'max_duration'
              ? {}
              : { details: { weight: set.weight ?? 0, reps: set.reps ?? 0 } })
          })
        }
      }
      return [...best.values()]
        .map(pr => ({ ...pr, exerciseName: names.get(pr.exerciseId)! }))
        .sort(
          (a, b) =>
            b.achievedAt.localeCompare(a.achievedAt) ||
            KINDS.indexOf(a.type) - KINDS.indexOf(b.type)
        )
    },

    /**
     * An Exercise's rep Sets over the last `days` local days (today
     * included), one point per day: total reps, and the top weight and Volume of its weighted Sets
     * (absent when every Set that day was bodyweight).
     */
    async progression(
      exerciseId: string,
      days: number,
      now = new Date()
    ): Promise<ExerciseProgressionData> {
      const sets = await driver.query<SetRow>(
        `SELECT exercise_id, exercise_name, weight, reps, duration_seconds,
           completed_at
         FROM log_sets
         WHERE exercise_id = ? AND completed_at >= ? AND reps IS NOT NULL
         ORDER BY completed_at`,
        [exerciseId, startOfDay(addDays(now, 1 - days)).toISOString()]
      )
      const byDay = new Map<string, ProgressionDataPoint>()
      for (const set of sets) {
        const date = formatLocalDate(set.completed_at)
        const point = byDay.get(date) ?? { date, reps: 0 }
        const weight = set.weight ?? 0
        const reps = set.reps ?? 0
        point.reps += reps
        if (weight > 0) {
          point.maxWeight = Math.max(point.maxWeight ?? 0, weight)
          point.volume = (point.volume ?? 0) + weight * reps
        }
        byDay.set(date, point)
      }
      const dataPoints = [...byDay.values()]
      const hasWeightData = dataPoints.some(
        point => point.maxWeight !== undefined
      )
      return {
        dataPoints,
        trend: trendOf(dataPoints, hasWeightData),
        hasWeightData
      }
    },

    /**
     * Exercises with at least one rep Set, most recently trained first, each
     * with the name it was last logged under.
     */
    async exercisesWithData(): Promise<{ id: string; name: string }[]> {
      // SQLite takes the bare columns from the row that holds the MAX.
      const rows = await driver.query<{
        exercise_id: string
        exercise_name: string
        last: string
      }>(
        `SELECT exercise_id, exercise_name, MAX(completed_at) AS last
         FROM log_sets WHERE reps IS NOT NULL
         GROUP BY exercise_id ORDER BY last DESC`
      )
      return rows.map(row => ({ id: row.exercise_id, name: row.exercise_name }))
    },

    /**
     * What to fill a new Session's Sets with: each Exercise's last rep Set,
     * the later position winning between Sets confirmed at the same moment.
     */
    async prefill(exerciseIds: string[]): Promise<PrefillMap> {
      if (!exerciseIds.length) return new Map()
      const rows = await driver.query<{
        exercise_id: string
        weight: number
        reps: number
      }>(
        `SELECT exercise_id, weight, reps FROM (
           SELECT exercise_id, weight, reps, ROW_NUMBER() OVER (
             PARTITION BY exercise_id ORDER BY completed_at DESC, position DESC
           ) AS latest
           FROM log_sets
           WHERE reps IS NOT NULL AND exercise_id IN (${placeholders(exerciseIds)})
         ) WHERE latest = 1`,
        exerciseIds
      )
      return new Map(
        rows.map(row => [
          row.exercise_id,
          { weight: row.weight, reps: row.reps }
        ])
      )
    },

    /** The Sessions logged against a Program, by its id. */
    async program(programId: string): Promise<ProgramProgress> {
      const rows = await summaries({ programId })
      return {
        sessionsCompleted: rows.length,
        timeSpentSeconds: sum(rows, duration)
      }
    }
  }
}

export type ProgressRepository = ReturnType<typeof createProgressRepository>
