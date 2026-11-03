import type { ProgramInput } from '@/lib/repositories/programs'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../../helpers/localStore'

let local: TestLocalStore
let squat: string
let plank: string

beforeEach(async () => {
  local = await createTestLocalStore()
  squat = (await local.repositories.exercises.create({ name: 'Squat' })).id
  plank = (await local.repositories.exercises.create({ name: 'Plank' })).id
})

afterEach(async () => {
  await local.close()
})

const programs = () => local.repositories.programs

const legDay = (): ProgramInput => ({
  name: 'Leg Day',
  description: 'Heavy',
  initialWarmup: { seconds: 300 },
  defaultRestBetweenExercises: 90,
  blocks: [
    {
      type: 'exercise',
      exerciseId: squat,
      sets: 3,
      targetReps: [5, 5, 3],
      restBetweenSets: [120, 180],
      note: 'Belt on the top set'
    },
    {
      type: 'exercise',
      exerciseId: plank,
      sets: 2,
      durationSeconds: 45,
      restBetweenSets: 30
    }
  ]
})

describe('ProgramsRepository', () => {
  it('starts empty', async () => {
    expect(await programs().list()).toEqual([])
  })

  it('creates a Program with a client-minted UUID and its Blocks in order', async () => {
    const created = await programs().create(legDay())

    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    )
    expect(created).toMatchObject({ ...legDay(), source: 'user' })
    expect(await programs().list()).toEqual([created])
  })

  it('keeps a default rest of 0 as 0, and no default rest as none', async () => {
    const zero = await programs().create({
      ...legDay(),
      name: 'Zero',
      defaultRestBetweenExercises: 0
    })
    const off = await programs().create({
      ...legDay(),
      name: 'Off',
      defaultRestBetweenExercises: undefined
    })

    const [listedOff, listedZero] = await programs().list()

    expect(listedZero.id).toBe(zero.id)
    expect(listedZero.defaultRestBetweenExercises).toBe(0)
    expect(listedOff.id).toBe(off.id)
    expect(listedOff).not.toHaveProperty('defaultRestBetweenExercises')
  })

  it('gives every Program its own id', async () => {
    const a = await programs().create(legDay())
    const b = await programs().create(legDay())

    expect(a.id).not.toBe(b.id)
    expect(await programs().list()).toHaveLength(2)
  })

  it('saves Blocks using any existing Exercise, whatever order they were created in', async () => {
    const later = await local.repositories.exercises.create({ name: 'Lunge' })

    const created = await programs().create({
      name: 'Mixed',
      blocks: [later.id, squat, plank].map(exerciseId => ({
        type: 'exercise' as const,
        exerciseId
      }))
    })

    expect(created.blocks.map(b => b.exerciseId)).toEqual([
      later.id,
      squat,
      plank
    ])
  })

  it('refuses a Block naming an Exercise that does not exist, storing nothing', async () => {
    await expect(
      programs().create({
        name: 'Ghost',
        blocks: [{ type: 'exercise', exerciseId: 'absent' }]
      })
    ).rejects.toThrow()

    expect(await programs().list()).toEqual([])
  })

  it('refuses an invalid Program', async () => {
    await expect(programs().create({ name: 'Empty', blocks: [] })).rejects.toThrow(
      /Validation failed/
    )
  })

  it('replaces a Program, keeping its id and creation time', async () => {
    const created = await programs().create(legDay())

    const updated = await programs().update(created.id, {
      name: 'Plank Day',
      blocks: [{ type: 'exercise', exerciseId: plank, sets: 1 }]
    })

    expect(updated).toEqual({
      id: created.id,
      name: 'Plank Day',
      blocks: [{ type: 'exercise', exerciseId: plank, sets: 1 }],
      source: 'user',
      createdAt: created.createdAt,
      updatedAt: updated.updatedAt
    })
    expect(await programs().list()).toEqual([updated])
  })

  it('refuses to update a Program that does not exist', async () => {
    await expect(programs().update('absent', legDay())).rejects.toThrow(
      /not found/
    )
  })

  it('deletes Programs, leaving the others', async () => {
    const a = await programs().create({ ...legDay(), name: 'A' })
    const b = await programs().create({ ...legDay(), name: 'B' })

    await programs().remove([a.id])

    expect(await programs().list()).toEqual([b])
  })

  describe('Exercises a Program uses', () => {
    it('refuses to delete them, naming the Programs that use them', async () => {
      await programs().create({ ...legDay(), name: 'Leg Day' })
      await programs().create({
        name: 'Core',
        blocks: [{ type: 'exercise', exerciseId: plank }]
      })

      await expect(
        local.repositories.exercises.remove([squat, plank])
      ).rejects.toThrow(
          'Plank is used by "Core", "Leg Day"; Squat is used by "Leg Day"'
      )
      expect(await local.repositories.exercises.list()).toHaveLength(2)
    })

    it('says up front why deleting them would be refused', async () => {
      await programs().create({ ...legDay(), name: 'Leg Day' })

      expect(
        await local.repositories.exercises.removalRefusal([squat, plank])
      ).toBe('Plank is used by "Leg Day"; Squat is used by "Leg Day"')
    })

    it('has no refusal for Exercises no Program uses', async () => {
      expect(
        await local.repositories.exercises.removalRefusal([squat])
      ).toBeNull()
      expect(await local.repositories.exercises.removalRefusal([])).toBeNull()
    })

    it('lets them go once no Program uses them', async () => {
      const program = await programs().create(legDay())
      await programs().remove([program.id])

      await local.repositories.exercises.remove([squat])

      expect((await local.repositories.exercises.list()).map(e => e.id)).toEqual(
        [plank]
      )
    })
  })

  describe('change signal', () => {
    it('tells subscribers after each write, and not after a refused one', async () => {
      const listener = vi.fn()
      programs().subscribe(listener)

      const created = await programs().create(legDay())
      await programs().update(created.id, legDay())
      await programs().remove([created.id])
      await programs()
        .create({ name: '', blocks: [] })
        .catch(() => undefined)

      expect(listener).toHaveBeenCalledTimes(3)
    })
  })
})
