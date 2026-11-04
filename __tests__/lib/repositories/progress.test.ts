import type { Log, LogSet } from '@/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../../helpers/localStore'

let local: TestLocalStore

beforeEach(async () => {
  local = await createTestLocalStore()
})

afterEach(async () => {
  await local.close()
})

const progress = () => local.repositories.progress

/** Local time, so day and week boundaries hold in any timezone. */
const at = (day: number, hour = 18, minute = 0) =>
  new Date(2026, 10, day, hour, minute).toISOString()

/** Tuesday 3 November 2026, evening. Its week starts Monday the 2nd. */
const NOW = new Date(2026, 10, 3, 21)

const lift = (exerciseId: string, weight: number, reps: number): LogSet => ({
  exerciseId,
  exerciseName: exerciseId,
  weight,
  reps,
  completedAt: ''
})

const hold = (exerciseId: string, durationSeconds: number): LogSet => ({
  exerciseId,
  exerciseName: exerciseId,
  durationSeconds,
  completedAt: ''
})

let nextId = 0

/** A Session completed on `day` (November 2026), lasting `minutes`. */
async function logSession(
  day: number,
  sets: LogSet[],
  { programId = 'legs', minutes = 60, id = `log-${++nextId}` } = {}
): Promise<string> {
  const completedAt = at(day)
  const log: Log = {
    id,
    programId,
    programName: programId,
    startedAt: new Date(
      Date.parse(completedAt) - minutes * 60_000
    ).toISOString(),
    completedAt,
    sets: sets.map((set, i) => ({ ...set, completedAt: at(day, 17, i) }))
  }
  await local.repositories.logs.append(log)
  return id
}

describe('Progress: overview', () => {
  it('is all zeros with no Logs', async () => {
    expect(await progress().overview(NOW)).toEqual({
      totalSessionsCompleted: 0,
      totalTimeSpentSeconds: 0,
      totalRepsCompleted: 0,
      activePrograms: 0,
      currentStreak: 0,
      recentActivity: []
    })
  })

  it('counts Sessions, their time and their reps; holds add no reps', async () => {
    await logSession(1, [lift('squat', 225, 5), lift('pushup', 0, 20)], {
      minutes: 45
    })
    await logSession(2, [lift('squat', 235, 3), hold('plank', 60)], {
      minutes: 30
    })

    const overview = await progress().overview(NOW)

    expect(overview.totalSessionsCompleted).toBe(2)
    expect(overview.totalTimeSpentSeconds).toBe(75 * 60)
    expect(overview.totalRepsCompleted).toBe(28)
  })

  it('a streak is consecutive local days with a Session, ending today or yesterday', async () => {
    for (const day of [-3, -1, 0, 1, 2, 2])
      await logSession(day, [lift('squat', 100, 5)])

    expect((await progress().overview(NOW)).currentStreak).toBe(4)
    await logSession(3, [lift('squat', 100, 5)])
    expect((await progress().overview(NOW)).currentStreak).toBe(5)
    expect(
      (await progress().overview(new Date(2026, 10, 5, 12))).currentStreak
    ).toBe(0)
  })

  it('active Programs are those with a Session in the last 30 days', async () => {
    await logSession(-40, [lift('squat', 100, 5)], { programId: 'old' })
    await logSession(1, [lift('squat', 100, 5)], { programId: 'legs' })
    await logSession(2, [lift('squat', 100, 5)], { programId: 'legs' })
    await logSession(3, [lift('bench', 100, 5)], { programId: 'push' })

    expect((await progress().overview(NOW)).activePrograms).toBe(2)
  })

  it('recent activity is the last 20 Sessions, newest first', async () => {
    for (let day = -21; day <= 3; day++) {
      await logSession(day, [lift('squat', 100, 5)], { programId: `p${day}` })
    }

    const { recentActivity } = await progress().overview(NOW)

    expect(recentActivity).toHaveLength(20)
    expect(recentActivity[0]).toEqual({ programId: 'p3', completedAt: at(3) })
    expect(recentActivity[19].programId).toBe('p-16')
  })
})

describe('Progress: this week', () => {
  it('covers the local Monday-to-Sunday week; Volume is weight × reps, so bodyweight and holds add none', async () => {
    await logSession(1, [lift('squat', 500, 10)]) // Sunday: last week
    await logSession(2, [lift('squat', 200, 5), lift('pushup', 0, 20)], {
      minutes: 40
    })
    await logSession(3, [lift('bench', 100, 8), hold('plank', 90)], {
      minutes: 20
    })

    expect(await progress().week(NOW)).toEqual({
      weekStart: '2026-11-02',
      weekEnd: '2026-11-08',
      sessionsCompleted: 2,
      totalTimeSeconds: 60 * 60,
      totalVolume: 200 * 5 + 100 * 8
    })
  })
})

describe('Progress: Consistency heatmap', () => {
  it('is a grid of local weeks ending this week, with Sessions per day', async () => {
    await logSession(-10, [lift('squat', 100, 5)]) // before the grid
    await logSession(27 - 31, [lift('squat', 100, 5)]) // Tue 27 Oct
    for (let i = 0; i < 4; i++) await logSession(2, [lift('squat', 100, 5)])
    await logSession(3, [lift('squat', 100, 5)])

    const data = await progress().consistency(2, NOW)

    expect(data.weeks.map(week => week.days[0].date)).toEqual([
      '2026-10-26',
      '2026-11-02'
    ])
    expect(data.weeks[0].days[1]).toEqual({
      date: '2026-10-27',
      sessionCount: 1,
      level: 1,
      isToday: false,
      isFuture: false
    })
    expect(data.weeks[1].days.slice(0, 3)).toEqual([
      {
        date: '2026-11-02',
        sessionCount: 4,
        level: 3,
        isToday: false,
        isFuture: false
      },
      {
        date: '2026-11-03',
        sessionCount: 1,
        level: 1,
        isToday: true,
        isFuture: false
      },
      {
        date: '2026-11-04',
        sessionCount: 0,
        level: 0,
        isToday: false,
        isFuture: true
      }
    ])
    expect(data).toMatchObject({ totalSessions: 6, activeDays: 3 })
  })
})

describe('Progress: per Program', () => {
  it('counts the Sessions logged against a Program and the time they took', async () => {
    await logSession(1, [lift('squat', 100, 5)], {
      programId: 'legs',
      minutes: 50
    })
    await logSession(2, [lift('squat', 100, 5)], {
      programId: 'legs',
      minutes: 40
    })
    await logSession(2, [lift('bench', 100, 5)], { programId: 'push' })

    expect(await progress().program('legs')).toEqual({
      sessionsCompleted: 2,
      timeSpentSeconds: 90 * 60
    })
    expect(await progress().program('gone')).toEqual({
      sessionsCompleted: 0,
      timeSpentSeconds: 0
    })
  })
})

describe('Progress: PRs', () => {
  it('are the best Set per Exercise and kind, first reached, newest first (heaviest kind first on a tie)', async () => {
    await logSession(1, [lift('squat', 200, 5), lift('squat', 225, 3)])
    await logSession(2, [lift('squat', 225, 2), lift('squat', 185, 12)])
    await logSession(3, [hold('plank', 60), hold('plank', 75)])

    const prs = await progress().prs()

    expect(prs).toEqual([
      {
        id: 'plank:max_duration',
        exerciseId: 'plank',
        exerciseName: 'plank',
        type: 'max_duration',
        value: 75,
        achievedAt: at(3, 17, 1)
      },
      {
        id: 'squat:estimated_1rm',
        exerciseId: 'squat',
        exerciseName: 'squat',
        type: 'estimated_1rm',
        value: 259,
        achievedAt: at(2, 17, 1),
        details: { weight: 185, reps: 12 }
      },
      {
        id: 'squat:max_volume',
        exerciseId: 'squat',
        exerciseName: 'squat',
        type: 'max_volume',
        value: 2220,
        achievedAt: at(2, 17, 1),
        details: { weight: 185, reps: 12 }
      },
      {
        id: 'squat:max_reps',
        exerciseId: 'squat',
        exerciseName: 'squat',
        type: 'max_reps',
        value: 12,
        achievedAt: at(2, 17, 1),
        details: { weight: 185, reps: 12 }
      },
      {
        id: 'squat:max_weight',
        exerciseId: 'squat',
        exerciseName: 'squat',
        type: 'max_weight',
        value: 225,
        achievedAt: at(1, 17, 1),
        details: { weight: 225, reps: 3 }
      }
    ])
  })

  it("carry the Exercise's latest logged name, so they outlive the Exercise", async () => {
    await logSession(1, [lift('squat', 200, 5)])
    await logSession(2, [
      { ...lift('squat', 100, 5), exerciseName: 'Back Squat' }
    ])

    const prs = await progress().prs()

    expect(new Set(prs.map(pr => pr.exerciseName))).toEqual(
      new Set(['Back Squat'])
    )
    expect(await progress().exercisesWithData()).toEqual([
      { id: 'squat', name: 'Back Squat' }
    ])
  })

  it('bodyweight Sets only ever set a rep PR', async () => {
    await logSession(1, [lift('pullup', 0, 15)])

    expect(await progress().prs()).toEqual([
      expect.objectContaining({ type: 'max_reps', value: 15 })
    ])
  })

  it('can be narrowed to some Exercises, and leave one Session out', async () => {
    await logSession(1, [lift('squat', 200, 5), lift('bench', 150, 5)])
    const today = await logSession(3, [lift('squat', 250, 1)])

    const prs = await progress().prs({
      exerciseIds: ['squat'],
      exceptLogId: today
    })

    expect(prs.find(pr => pr.type === 'max_weight')?.value).toBe(200)
    expect(prs.every(pr => pr.exerciseId === 'squat')).toBe(true)
  })
})

describe('Progress: Progression', () => {
  it('is one point per local day: reps, the top weight and the Volume', async () => {
    await logSession(-40, [lift('squat', 100, 5)]) // outside 30 days
    await logSession(1, [lift('squat', 200, 5), lift('squat', 210, 3)])
    await logSession(1, [lift('squat', 0, 10)])
    await logSession(2, [lift('squat', 0, 12), lift('bench', 150, 5)])

    const data = await progress().progression('squat', 30, NOW)

    expect(data.dataPoints).toEqual([
      {
        date: '2026-11-01',
        reps: 18,
        maxWeight: 210,
        volume: 200 * 5 + 210 * 3
      },
      { date: '2026-11-02', reps: 12 }
    ])
    expect(data.hasWeightData).toBe(true)
  })

  it('covers the last `days` local days in full, today included', async () => {
    const lateOn = (day: number) => ({
      ...lift('squat', 100, 5),
      completedAt: at(day, 22)
    })
    await local.repositories.logs.append({
      id: 'late',
      programId: 'legs',
      programName: 'legs',
      startedAt: at(0, 21),
      completedAt: at(1, 22),
      sets: [lateOn(0), lateOn(1)]
    })

    const { dataPoints } = await progress().progression('squat', 3, NOW)

    expect(dataPoints.map(point => point.date)).toEqual(['2026-11-01'])
  })

  it('trends on top weight, comparing the first half of the points with the second', async () => {
    await logSession(-2, [lift('squat', 100, 5)])
    await logSession(-1, [lift('squat', 100, 5)])
    await logSession(1, [lift('squat', 120, 5)])
    await logSession(2, [lift('squat', 120, 5)])

    expect((await progress().progression('squat', 30, NOW)).trend).toEqual({
      direction: 'up',
      percentChange: 20
    })
  })

  it('is empty and stable for an Exercise with no Sets', async () => {
    expect(await progress().progression('squat', 30, NOW)).toEqual({
      dataPoints: [],
      trend: { direction: 'stable', percentChange: 0 },
      hasWeightData: false
    })
  })

  it('lists the Exercises that have rep Sets, most recently trained first', async () => {
    await logSession(1, [lift('squat', 100, 5), hold('plank', 60)])
    await logSession(2, [lift('bench', 100, 5)])

    expect(await progress().exercisesWithData()).toEqual([
      { id: 'bench', name: 'bench' },
      { id: 'squat', name: 'squat' }
    ])
  })
})

describe('Progress: prefill', () => {
  it('takes the later Set when two were confirmed at the same moment', async () => {
    const moment = at(1, 17)
    await local.repositories.logs.append({
      id: 'old-build',
      programId: 'legs',
      programName: 'legs',
      startedAt: at(1, 16),
      completedAt: moment,
      sets: [100, 110, 120, 130].map(weight => ({
        ...lift('squat', weight, 5),
        completedAt: moment
      }))
    })

    expect(await progress().prefill(['squat'])).toEqual(
      new Map([['squat', { weight: 130, reps: 5 }]])
    )
  })

  it('is the last rep Set logged for each Exercise', async () => {
    await logSession(1, [lift('squat', 200, 5), lift('bench', 150, 8)])
    await logSession(2, [lift('squat', 210, 5), lift('squat', 215, 3)])
    await logSession(3, [hold('plank', 60)])

    expect(
      await progress().prefill(['squat', 'bench', 'plank', 'row'])
    ).toEqual(
      new Map([
        ['squat', { weight: 215, reps: 3 }],
        ['bench', { weight: 150, reps: 8 }]
      ])
    )
  })
})

describe('Progress: change signal', () => {
  it('signals when a Log is appended, so readers recompute', async () => {
    const listener = vi.fn()
    progress().subscribe(listener)

    await logSession(1, [lift('squat', 100, 5)])

    expect(listener).toHaveBeenCalledTimes(1)
  })
})

describe('Progress: a heavy user', () => {
  const EXERCISES = Array.from({ length: 40 }, (_, i) => `exercise-${i}`)
  const SESSIONS = 1000
  const SETS_PER_SESSION = 30

  /**
   * Everything the Statistics tab, Home and a Session start read, together —
   * one entry per Repository read, so each must cost a fixed number of
   * statements no matter how much history sits behind it.
   */
  const reads = (now: Date) => [
    () => progress().overview(now),
    () => progress().week(now),
    () => progress().consistency(12, now),
    () => progress().program('program-1'),
    () => progress().prs(),
    () =>
      progress().prs({
        exerciseIds: EXERCISES.slice(0, 8),
        exceptLogId: 'log-1'
      }),
    () => progress().progression('exercise-1', 90, now),
    () => progress().exercisesWithData(),
    () => progress().prefill(EXERCISES.slice(0, 8))
  ]

  /** `sessions` Sessions at ~30 Sets each: ~4 a week, ~4.5 years. */
  async function seedHistory(sessions = SESSIONS): Promise<{ days: number[] }> {
    const days: number[] = []
    for (let s = 0; s < sessions; s++) {
      const day = 3 - Math.floor(s / 1.5)
      days.push(day)
      const sets = Array.from({ length: SETS_PER_SESSION }, (_, i) =>
        i % 10 === 9
          ? hold(EXERCISES[(s + i) % 40], 30 + (s % 30))
          : lift(EXERCISES[(s + i) % 40], 50 + (s % 100), 5 + (i % 6))
      )
      await logSession(day, sets, { programId: `program-${s % 6}` })
    }
    return { days }
  }

  /** The SQL each read asks the Driver for, one inner array per read. */
  async function statementsPerRead(now: Date): Promise<string[][]> {
    const query = vi.spyOn(local.store.driver, 'query')
    try {
      const statements: string[][] = []
      for (const read of reads(now)) {
        const before = query.mock.calls.length
        await read()
        statements.push(query.mock.calls.slice(before).map(([sql]) => sql))
      }
      return statements
    } finally {
      query.mockRestore()
    }
  }

  /** How many rows the Driver handed back, statement by statement. */
  async function rowsReadBy(read: () => Promise<unknown>): Promise<number[]> {
    const query = vi.spyOn(local.store.driver, 'query')
    try {
      await read()
      const results = await Promise.all(
        query.mock.results.map(result => result.value as Promise<unknown[]>)
      )
      return results.map(rows => rows.length)
    } finally {
      query.mockRestore()
    }
  }

  // These are structural, not timed: a wall-clock budget here measures the
  // machine (it failed at 717 ms on an idle tree, and at 516 ms while another
  // build compiled). Counting statements and rows catches the same regressions
  // — N+1 reads and materialised cross products — on any machine.

  it('issues one statement per read, the same statement whatever the history', async () => {
    await seedHistory(4)
    const small = await statementsPerRead(NOW)

    await seedHistory() // 1,000 Sessions, 30,000 Sets on top
    const heavy = await statementsPerRead(NOW)

    // Same statements in the same order: nothing fans out per Session or Set.
    expect(heavy).toEqual(small)
    // And exactly one statement each, not merely a stable count above one.
    expect(heavy.map(statements => statements.length)).toEqual(
      reads(NOW).map(() => 1)
    )
  }, 30_000)

  it('folds Sets inside SQL instead of materialising a row per Set', async () => {
    const { days } = await seedHistory()

    // One row per Session for the aggregates: the 30,000 Sets are summed by
    // SQLite, never shipped up to be looped over.
    expect(await rowsReadBy(() => progress().overview(NOW))).toEqual([SESSIONS])

    // `week` reads this week's Sessions, not the 4.5 years behind them.
    const thisWeek = days.filter(day => day >= 2 && day <= 8).length
    expect(await rowsReadBy(() => progress().week(NOW))).toEqual([thisWeek])

    // One row per Exercise, not per Set: 40, not 30,000.
    expect(await rowsReadBy(() => progress().exercisesWithData())).toEqual([
      EXERCISES.length
    ])

    // One row per requested Exercise, not per Set.
    expect(
      await rowsReadBy(() => progress().prefill(EXERCISES.slice(0, 8)))
    ).toEqual([8])

    // PRs do look at every Set — one row each, never a Set × Session product.
    expect(await rowsReadBy(() => progress().prs())).toEqual([
      SESSIONS * SETS_PER_SESSION
    ])
  }, 30_000)
})
