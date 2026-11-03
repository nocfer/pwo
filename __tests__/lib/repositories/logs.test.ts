import type { Log } from '@/types'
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

const logs = () => local.repositories.logs

const legDay = (overrides: Partial<Log> = {}): Log => ({
  id: 'log-1',
  programId: 'program-1',
  programName: 'Leg Day',
  startedAt: '2026-11-02T10:00:00.000Z',
  completedAt: '2026-11-02T11:00:00.000Z',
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
      completedAt: '2026-11-02T10:15:00.000Z'
    },
    {
      exerciseId: 'plank',
      exerciseName: 'Plank',
      durationSeconds: 52,
      completedAt: '2026-11-02T10:30:00.000Z'
    }
  ],
  ...overrides
})

describe('LogsRepository', () => {
  it('starts empty', async () => {
    expect(await logs().list()).toEqual([])
  })

  it('appends a Log with rep and hold Sets, and lists it back as written', async () => {
    await logs().append(legDay())

    expect(await logs().list()).toEqual([legDay()])
  })

  it('appending the same Log twice keeps one, and the first one wins', async () => {
    await logs().append(legDay())
    await logs().append(legDay({ programName: 'Renamed', sets: legDay().sets.slice(0, 1) }))

    expect(await logs().list()).toEqual([legDay()])
  })

  it('refuses a Log with no Sets, and stores nothing', async () => {
    await expect(logs().append(legDay({ sets: [] }))).rejects.toThrow(
      'at least one Set'
    )

    expect(await logs().list()).toEqual([])
  })

  it('lists newest first, within a range that includes from and excludes to', async () => {
    const at = (id: string, completedAt: string) =>
      logs().append(legDay({ id, completedAt }))
    await at('mon', '2026-11-02T11:00:00.000Z')
    await at('wed', '2026-11-04T11:00:00.000Z')
    await at('fri', '2026-11-06T11:00:00.000Z')

    const ids = async (range?: { from?: string; to?: string }) =>
      (await logs().list(range)).map(log => log.id)

    expect(await ids()).toEqual(['fri', 'wed', 'mon'])
    expect(
      await ids({
        from: '2026-11-04T11:00:00.000Z',
        to: '2026-11-06T11:00:00.000Z'
      })
    ).toEqual(['wed'])
    expect(await ids({ from: '2026-11-03T00:00:00.000Z' })).toEqual([
      'fri',
      'wed'
    ])
    expect(await ids({ to: '2026-11-03T00:00:00.000Z' })).toEqual(['mon'])
  })

  it('signals readers once per new Log, not for a repeat', async () => {
    const listener = vi.fn()
    logs().subscribe(listener)

    await logs().append(legDay())
    await logs().append(legDay())

    expect(listener).toHaveBeenCalledTimes(1)
  })

  it('outlives the Program and Exercises it was recorded from', async () => {
    const { exercises, programs } = local.repositories
    const squat = await exercises.create({ name: 'Squat' })
    const program = await programs.create({
      name: 'Leg Day',
      blocks: [{ type: 'exercise', exerciseId: squat.id, sets: 1 }]
    })
    const log = legDay({
      programId: program.id,
      sets: [{ ...legDay().sets[0], exerciseId: squat.id }]
    })
    await logs().append(log)

    await programs.remove([program.id])
    await exercises.remove([squat.id])

    expect(await logs().list()).toEqual([log])
  })
})
