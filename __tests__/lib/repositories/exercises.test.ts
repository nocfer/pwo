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

const exercises = () => local.repositories.exercises

describe('ExercisesRepository', () => {
  it('starts empty', async () => {
    expect(await exercises().list()).toEqual([])
  })

  it('creates an Exercise with a client-minted UUID', async () => {
    const created = await exercises().create({
      name: 'Push Up',
      category: 'strength',
      icon: 'barbell'
    })

    expect(created.id).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
    )
    expect(await exercises().list()).toEqual([created])
    expect(created).toMatchObject({
      name: 'Push Up',
      category: 'strength',
      icon: 'barbell',
      source: 'user'
    })
  })

  it('gives every Exercise its own id', async () => {
    const a = await exercises().create({ name: 'Squat' })
    const b = await exercises().create({ name: 'Lunge' })

    expect(a.id).not.toBe(b.id)
  })

  it('lists Exercises by name, ignoring case', async () => {
    await exercises().create({ name: 'squat' })
    await exercises().create({ name: 'Bench Press' })
    await exercises().create({ name: 'Deadlift' })

    const names = (await exercises().list()).map(e => e.name)

    expect(names).toEqual(['Bench Press', 'Deadlift', 'squat'])
  })

  it('renames an Exercise, keeping its id and creation time', async () => {
    const created = await exercises().create({ name: 'Pushup' })

    const renamed = await exercises().update(created.id, {
      name: 'Push Up',
      category: 'strength'
    })

    expect(renamed).toMatchObject({
      id: created.id,
      name: 'Push Up',
      category: 'strength',
      createdAt: created.createdAt
    })
    expect(await exercises().list()).toEqual([renamed])
  })

  it('refuses to update an Exercise that does not exist', async () => {
    await expect(
      exercises().update('absent', { name: 'Push Up' })
    ).rejects.toThrow(/not found/)
  })

  it('refuses an invalid Exercise and stores nothing', async () => {
    await expect(exercises().create({ name: '' })).rejects.toThrow(
      /Validation failed/
    )

    expect(await exercises().list()).toEqual([])
  })

  it('refuses a name already in use, whatever its case', async () => {
    await exercises().create({ name: 'Squat' })

    await expect(exercises().create({ name: 'SQUAT' })).rejects.toThrow(
      'Name "SQUAT" is already in use'
    )
  })

  it('refuses a rename onto another Exercise', async () => {
    await exercises().create({ name: 'Squat' })
    const lunge = await exercises().create({ name: 'Lunge' })

    await expect(
      exercises().update(lunge.id, { name: 'squat' })
    ).rejects.toThrow(/already in use/)
  })

  it('lets an Exercise keep its own name in a different case', async () => {
    const squat = await exercises().create({ name: 'squat' })

    const renamed = await exercises().update(squat.id, { name: 'Squat' })

    expect(renamed.name).toBe('Squat')
  })

  it('deletes Exercises, leaving the others', async () => {
    const a = await exercises().create({ name: 'Squat' })
    const b = await exercises().create({ name: 'Lunge' })
    const c = await exercises().create({ name: 'Plank' })

    await exercises().remove([a.id, c.id])

    expect(await exercises().list()).toEqual([b])
  })

  describe('change signal', () => {
    it('tells subscribers after each write', async () => {
      const listener = vi.fn()
      exercises().subscribe(listener)

      const squat = await exercises().create({ name: 'Squat' })
      expect(listener).toHaveBeenCalledTimes(1)

      await exercises().update(squat.id, { name: 'Back Squat' })
      expect(listener).toHaveBeenCalledTimes(2)

      await exercises().remove([squat.id])
      expect(listener).toHaveBeenCalledTimes(3)
    })

    it('stays quiet when a write is refused', async () => {
      const listener = vi.fn()
      exercises().subscribe(listener)

      await exercises()
        .create({ name: '' })
        .catch(() => undefined)

      expect(listener).not.toHaveBeenCalled()
    })

    it('stops telling a subscriber once it unsubscribes', async () => {
      const listener = vi.fn()
      const unsubscribe = exercises().subscribe(listener)

      unsubscribe()
      await exercises().create({ name: 'Squat' })

      expect(listener).not.toHaveBeenCalled()
    })

    it('fires only once the write is readable', async () => {
      let seen: string[] = []
      exercises().subscribe(() => {
        void exercises()
          .list()
          .then(list => (seen = list.map(e => e.name)))
      })

      await exercises().create({ name: 'Squat' })

      await vi.waitFor(() => expect(seen).toEqual(['Squat']))
    })
  })
})
