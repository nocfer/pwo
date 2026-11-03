import {
  decodeProgramFromShare,
  encodeProgramForShare
} from '@/lib/utils/programShare'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createTestLocalStore, type TestLocalStore } from '../helpers/localStore'

let phone: TestLocalStore
let friend: TestLocalStore

beforeEach(async () => {
  phone = await createTestLocalStore()
  friend = await createTestLocalStore()
})

afterEach(async () => {
  await phone.close()
  await friend.close()
})

async function shareLegDay() {
  const squat = await phone.repositories.exercises.create({ name: 'Squat' })
  const program = await phone.repositories.programs.create({
    name: 'Leg Day',
    defaultRestBetweenExercises: 0,
    blocks: [{ type: 'exercise', exerciseId: squat.id, sets: 3, targetReps: 5 }]
  })
  const names = new Map([[squat.id, squat.name]])
  return decodeProgramFromShare(encodeProgramForShare(program, names))
}

describe('importing a shared Program', () => {
  it('saves a copy on the same device, reusing its Exercises', async () => {
    const shared = await shareLegDay()

    const copy = await phone.repositories.programs.importShared(shared)

    const [squat] = await phone.repositories.exercises.list()
    expect(copy.blocks).toEqual([
      { type: 'exercise', exerciseId: squat.id, sets: 3, targetReps: 5 }
    ])
    expect(copy.defaultRestBetweenExercises).toBe(0)
    expect(await phone.repositories.programs.list()).toHaveLength(2)
  })

  it('matches an Exercise on another device by name, ignoring case', async () => {
    const shared = await shareLegDay()
    const theirs = await friend.repositories.exercises.create({ name: 'SQUAT' })

    const copy = await friend.repositories.programs.importShared(shared)

    expect(copy.blocks[0].exerciseId).toBe(theirs.id)
    expect(await friend.repositories.exercises.list()).toHaveLength(1)
  })

  it('creates the Exercises another device does not have, signalling their readers', async () => {
    const shared = await shareLegDay()
    const exerciseReader = vi.fn()
    friend.repositories.exercises.subscribe(exerciseReader)

    const copy = await friend.repositories.programs.importShared(shared)

    const [created] = await friend.repositories.exercises.list()
    expect(created.name).toBe('Squat')
    expect(copy.blocks[0].exerciseId).toBe(created.id)
    expect(exerciseReader).toHaveBeenCalled()
  })

  it('refuses a code naming no Exercise this device can resolve, storing nothing', async () => {
    await expect(
      friend.repositories.programs.importShared({
        name: 'Old',
        blocks: [
          { type: 'exercise', exerciseId: 'a', exerciseName: 'Squat' },
          { type: 'exercise', exerciseId: 'unknown-id' }
        ]
      })
    ).rejects.toThrow(/Exercise/)
    expect(await friend.repositories.programs.list()).toEqual([])
    expect(await friend.repositories.exercises.list()).toEqual([])
  })

  it('stores nothing when an Exercise it would create is invalid', async () => {
    await expect(
      friend.repositories.programs.importShared({
        name: 'Old',
        blocks: [
          { type: 'exercise', exerciseId: 'a', exerciseName: 'Squat' },
          { type: 'exercise', exerciseId: 'b', exerciseName: 'Squat!' }
        ]
      })
    ).rejects.toThrow(/name format/)
    expect(await friend.repositories.exercises.list()).toEqual([])
  })
})

describe('decoding a shared Program', () => {
  it('refuses data that is not a valid Program', () => {
    expect(() => decodeProgramFromShare('{"name":"P","blocks":[]}')).toThrow(
      'Invalid program data structure'
    )
    expect(() =>
      decodeProgramFromShare(
        '{"name":"P","blocks":[{"type":"exercise","exerciseId":"e","exerciseName":5}]}'
      )
    ).toThrow('Invalid program data structure')
    expect(() => decodeProgramFromShare('not json')).toThrow(
      'Invalid JSON format'
    )
  })
})
