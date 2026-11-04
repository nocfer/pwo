import type { Log } from '@/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../../helpers/localStore'

let source: TestLocalStore
let target: TestLocalStore

beforeEach(async () => {
  source = await createTestLocalStore()
  target = await createTestLocalStore()
})

afterEach(async () => {
  vi.useRealTimers()
  await source.close()
  await target.close()
})

const contents = async (local: TestLocalStore) => ({
  exercises: await local.repositories.exercises.list(),
  programs: await local.repositories.programs.list(),
  logs: await local.repositories.logs.list()
})

const legDayLog = (squat: string, overrides: Partial<Log> = {}): Log => ({
  id: 'log-1',
  programId: 'program-1',
  programName: 'Leg Day',
  startedAt: '2026-11-02T10:00:00.000Z',
  completedAt: '2026-11-02T11:00:00.000Z',
  sets: [
    {
      exerciseId: squat,
      exerciseName: 'Squat',
      weight: 225,
      reps: 5,
      completedAt: '2026-11-02T10:10:00.000Z'
    },
    {
      exerciseId: 'deleted-plank',
      exerciseName: 'Plank',
      durationSeconds: 52,
      completedAt: '2026-11-02T10:30:00.000Z'
    }
  ],
  ...overrides
})

/** A store with two Exercises, a Program using both, and one Log. */
async function seed(local: TestLocalStore) {
  const { exercises, programs, logs } = local.repositories
  const squat = await exercises.create({
    name: 'Squat',
    category: 'strength',
    icon: 'barbell'
  })
  const plank = await exercises.create({ name: 'Plank' })
  const program = await programs.create({
    name: 'Leg Day',
    description: 'Heavy',
    initialWarmup: { seconds: 300 },
    defaultRestBetweenExercises: 0,
    blocks: [
      {
        type: 'exercise',
        exerciseId: squat.id,
        sets: 3,
        targetReps: [5, 5, 3],
        restBetweenSets: [120, 180],
        note: 'Belt on the top set'
      },
      { type: 'exercise', exerciseId: plank.id, durationSeconds: 45 }
    ]
  })
  await logs.append(legDayLog(squat.id))
  return { squat, plank, program }
}

describe('Backup', () => {
  it('restores into an empty store exactly what was backed up', async () => {
    await seed(source)

    await target.repositories.backup.restore(
      await source.repositories.backup.create()
    )

    expect(await contents(target)).toEqual(await contents(source))
  })

  it('adds what is missing to a store with data, and duplicates nothing when restored twice', async () => {
    await seed(source)
    const bench = await target.repositories.exercises.create({ name: 'Bench' })
    await target.repositories.logs.append(
      legDayLog(bench.id, { id: 'log-local' })
    )
    const theirs = await contents(source)
    const file = await source.repositories.backup.create()

    await target.repositories.backup.restore(file)
    await target.repositories.backup.restore(file)

    const merged = await contents(target)
    expect(merged.exercises.map(e => e.name)).toEqual([
      'Bench',
      'Plank',
      'Squat'
    ])
    expect(merged.programs).toEqual(theirs.programs)
    expect(merged.logs.map(log => log.id).sort()).toEqual([
      'log-1',
      'log-local'
    ])
  })

  it('merges an Exercise into the local one with the same name, and points its Blocks and Sets there', async () => {
    const { program } = await seed(source)
    const squat = await target.repositories.exercises.create({ name: 'SQUAT' })

    await target.repositories.backup.restore(
      await source.repositories.backup.create()
    )

    const merged = await contents(target)
    expect(merged.exercises.map(e => [e.name, e.id])).toEqual([
      ['Plank', expect.any(String)],
      ['SQUAT', squat.id]
    ])
    const [restored] = merged.programs
    expect(restored.id).toBe(program.id)
    expect(restored.blocks[0].exerciseId).toBe(squat.id)
    expect(merged.logs[0].sets[0]).toMatchObject({
      exerciseId: squat.id,
      exerciseName: 'Squat'
    })
  })

  it('keeps the newer side of an Exercise or Program present in both', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-01T00:00:00.000Z'))
    const { squat, plank, program } = await seed(source)
    await target.repositories.backup.restore(
      await source.repositories.backup.create()
    )
    vi.setSystemTime(new Date('2026-11-02T00:00:00.000Z'))
    await source.repositories.exercises.update(squat.id, { name: 'Back Squat' })
    await target.repositories.exercises.update(plank.id, { name: 'Side Plank' })
    await source.repositories.programs.update(program.id, {
      ...program,
      name: 'Leg Day v2'
    })

    await target.repositories.backup.restore(
      await source.repositories.backup.create()
    )

    const merged = await contents(target)
    expect(merged.exercises.map(e => e.name)).toEqual([
      'Back Squat',
      'Side Plank'
    ])
    expect(merged.programs.map(p => p.name)).toEqual(['Leg Day v2'])
  })

  it('applies a rename before matching names, so a name freed by it is not merged away', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-01T00:00:00.000Z'))
    const { squat, plank, program } = await seed(source)
    await target.repositories.backup.restore(
      await source.repositories.backup.create()
    )
    vi.setSystemTime(new Date('2026-11-02T00:00:00.000Z'))
    await source.repositories.exercises.update(squat.id, { name: 'Zquat' })
    const newSquat = await source.repositories.exercises.create({
      name: 'Squat'
    })
    await source.repositories.programs.update(program.id, {
      ...program,
      blocks: [{ type: 'exercise', exerciseId: newSquat.id, sets: 1 }]
    })

    await target.repositories.backup.restore(
      await source.repositories.backup.create()
    )

    const merged = await contents(target)
    expect(merged.exercises.map(e => [e.name, e.id])).toEqual([
      ['Plank', plank.id],
      ['Squat', newSquat.id],
      ['Zquat', squat.id]
    ])
    expect(merged.programs[0].blocks[0].exerciseId).toBe(newSquat.id)
  })

  describe('Media stays on the device', () => {
    const photo = { kind: 'photo' as const, fileName: 'mine.jpg' }

    it('leaves Media out of a Backup', async () => {
      const { squat } = await seed(source)
      await source.repositories.exercises.setMedia(squat.id, photo)

      const file = JSON.parse(await source.repositories.backup.create())

      expect(file.exercises.map((e: object) => 'media' in e)).toEqual([
        false,
        false
      ])
    })

    it('keeps the local Media when a newer backup Exercise replaces the rest', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-11-01T00:00:00.000Z'))
      const { squat } = await seed(source)
      await target.repositories.backup.restore(
        await source.repositories.backup.create()
      )
      await target.repositories.exercises.setMedia(squat.id, photo)
      vi.setSystemTime(new Date('2026-11-02T00:00:00.000Z'))
      await source.repositories.exercises.update(squat.id, {
        name: 'Back Squat'
      })

      await target.repositories.backup.restore(
        await source.repositories.backup.create()
      )

      const [restored] = (await contents(target)).exercises
      expect(restored).toMatchObject({ name: 'Back Squat', media: photo })
    })

    it('keeps the local Media when a backup Exercise folds into it by name', async () => {
      await seed(source)
      const mine = await target.repositories.exercises.create({ name: 'SQUAT' })
      await target.repositories.exercises.setMedia(mine.id, photo)

      await target.repositories.backup.restore(
        await source.repositories.backup.create()
      )

      expect(
        (await contents(target)).exercises.map(e => [e.name, e.media])
      ).toEqual([
        ['Plank', undefined],
        ['SQUAT', photo]
      ])
    })

    it('ignores Media a backup file carries anyway', async () => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date('2026-11-01T00:00:00.000Z'))
      const { squat } = await seed(source)
      await target.repositories.backup.restore(
        await source.repositories.backup.create()
      )
      vi.setSystemTime(new Date('2026-11-02T00:00:00.000Z'))
      await source.repositories.exercises.update(squat.id, {
        name: 'Back Squat'
      })
      const file = JSON.parse(await source.repositories.backup.create())
      const foreign = { kind: 'photo', fileName: 'theirs.jpg' }

      await target.repositories.backup.restore(
        JSON.stringify({
          ...file,
          exercises: [
            ...file.exercises.map((e: object) => ({ ...e, media: foreign })),
            {
              ...file.exercises[0],
              id: 'new-one',
              name: 'Lunge',
              media: foreign
            }
          ]
        })
      )

      expect(
        (await contents(target)).exercises.map(e => [e.name, e.media])
      ).toEqual([
        ['Back Squat', undefined],
        ['Lunge', undefined],
        ['Plank', undefined]
      ])
    })
  })

  it('signals readers of every Repository it wrote to', async () => {
    await seed(source)
    const heard = { exercises: 0, programs: 0, logs: 0 }
    for (const key of ['exercises', 'programs', 'logs'] as const) {
      target.repositories[key].subscribe(() => heard[key]++)
    }
    const file = await source.repositories.backup.create()

    await expect(target.repositories.backup.restore(file)).resolves.toEqual({
      exercises: 2,
      programs: 1,
      logs: 1
    })
    await target.repositories.backup.restore(file)

    expect(heard).toEqual({ exercises: 1, programs: 1, logs: 1 })
  })

  it('refuses a backup from a newer format, and leaves the store untouched', async () => {
    await seed(source)
    const file = JSON.parse(await source.repositories.backup.create())

    await expect(
      target.repositories.backup.restore(
        JSON.stringify({ ...file, version: file.version + 1 })
      )
    ).rejects.toThrow(/newer version of PWO/)
    expect(await contents(target)).toEqual({
      exercises: [],
      programs: [],
      logs: []
    })
  })

  describe('refuses a corrupt file and leaves the store untouched', () => {
    type File = Record<string, any>
    const corrupt: [string, (file: File) => unknown, RegExp][] = [
      ['not JSON', () => '{"format": "pwo-ba', /not a PWO backup/],
      ['another JSON file', () => [{ name: 'Leg Day' }], /not a PWO backup/],
      ['a missing list', file => ({ ...file, logs: undefined }), /logs/],
      [
        'an invalid Exercise',
        file => ({ ...file, exercises: [{ ...file.exercises[0], name: '' }] }),
        /Exercise 1/
      ],
      [
        'a repeated id',
        file => ({ ...file, programs: [file.programs[0], file.programs[0]] }),
        /programs repeat an id/
      ],
      [
        'an Exercise whose name is not text',
        file => ({ ...file, exercises: [{ ...file.exercises[0], name: {} }] }),
        /Exercise 1/
      ],
      [
        'an invalid Program',
        file => ({ ...file, programs: [{ ...file.programs[0], blocks: [] }] }),
        /Program 1/
      ],
      [
        'a Block whose Exercise is not in the backup',
        file => ({ ...file, exercises: file.exercises.slice(0, 1) }),
        /Leg Day.*Exercise missing from the backup/
      ],
      [
        'a Set with neither reps nor a duration',
        file => ({
          ...file,
          logs: [
            {
              ...file.logs[0],
              sets: [{ ...file.logs[0].sets[0], reps: undefined }]
            }
          ]
        }),
        /Log 1/
      ],
      [
        'a bad date',
        file => ({
          ...file,
          logs: [{ ...file.logs[0], completedAt: 'yesterday' }]
        }),
        /Log 1/
      ]
    ]

    it.each(corrupt)('%s', async (_, damage, reason) => {
      await seed(source)
      await target.repositories.exercises.create({ name: 'Mine' })
      const before = await contents(target)
      const damaged = damage(
        JSON.parse(await source.repositories.backup.create())
      )

      await expect(
        target.repositories.backup.restore(
          typeof damaged === 'string' ? damaged : JSON.stringify(damaged)
        )
      ).rejects.toThrow(reason)
      expect(await contents(target)).toEqual(before)
    })
  })
})
