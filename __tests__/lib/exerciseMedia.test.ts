import { photoResize, saveExercise } from '@/lib/exerciseMedia'
import type { ExerciseMedia } from '@/types'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../helpers/localStore'

let local: TestLocalStore
const removed: string[] = []
const removeFile = (media: ExerciseMedia) => {
  removed.push(media.fileName)
}

beforeEach(async () => {
  local = await createTestLocalStore()
  removed.length = 0
})

afterEach(async () => {
  await local.close()
})

const exercises = () => local.repositories.exercises
const save = (input: Parameters<typeof saveExercise>[2]) =>
  saveExercise(exercises(), removeFile, input)
const photo = (fileName: string): ExerciseMedia => ({
  kind: 'photo',
  fileName
})

describe('saveExercise', () => {
  it('creates an Exercise with the Media picked on the form', async () => {
    const squat = await save({ name: 'Squat', media: photo('a.jpg') })

    expect(squat.media).toEqual(photo('a.jpg'))
    expect(await exercises().list()).toEqual([squat])
    expect(removed).toEqual([])
  })

  it('creates an Exercise without Media', async () => {
    const squat = await save({ name: 'Squat' })

    expect(squat.media).toBeUndefined()
  })

  it('replaces Media, deleting the old file', async () => {
    const { id } = await save({ name: 'Squat', media: photo('a.jpg') })

    const squat = await save({ id, name: 'Squat', media: photo('b.jpg') })

    expect(squat.media).toEqual(photo('b.jpg'))
    expect(removed).toEqual(['a.jpg'])
  })

  it('removes Media, deleting its file', async () => {
    const { id } = await save({ name: 'Squat', media: photo('a.jpg') })

    const squat = await save({ id, name: 'Squat', media: null })

    expect(squat.media).toBeUndefined()
    expect((await exercises().list())[0].media).toBeUndefined()
    expect(removed).toEqual(['a.jpg'])
  })

  it('leaves Media alone when the form did not change it', async () => {
    const { id } = await save({ name: 'Squat', media: photo('a.jpg') })

    const squat = await save({ id, name: 'Back Squat' })

    expect(squat).toMatchObject({ name: 'Back Squat', media: photo('a.jpg') })
    expect(removed).toEqual([])
  })

  it('keeps the old Media and its file when the write fails', async () => {
    await save({ name: 'Lunge' })
    const { id } = await save({ name: 'Squat', media: photo('a.jpg') })

    await expect(
      save({ id, name: 'Lunge', media: photo('b.jpg') })
    ).rejects.toThrow(/already in use/)

    expect((await exercises().list())[1].media).toEqual(photo('a.jpg'))
    expect(removed).toEqual([])
  })

  it('deletes the old file only after readers can see the new Media', async () => {
    const { id } = await save({ name: 'Squat', media: photo('a.jpg') })
    const seen: (string | undefined)[] = []
    exercises().subscribe(() => {
      seen.push(`notified with ${removed.length} removed`)
    })

    await save({ id, name: 'Squat', media: photo('b.jpg') })

    expect(seen.at(-1)).toBe('notified with 0 removed')
    expect(removed).toEqual(['a.jpg'])
  })
})

describe('photoResize', () => {
  it.each([
    ['a portrait photo', 3024, 4032, { height: 1080 }],
    ['a landscape photo', 4032, 3024, { width: 1080 }],
    ['a square photo', 2000, 2000, { width: 1080 }],
    ['a photo already small enough', 800, 1080, null]
  ])(
    'brings the long edge of %s down to 1080 px',
    (_, width, height, resize) => {
      expect(photoResize(width, height)).toEqual(resize)
    }
  )
})

it('keeps saving when deleting the old file fails', async () => {
  const local = await createTestLocalStore()
  const failing = vi.fn(() => {
    throw new Error('disk on fire')
  })
  const squat = await saveExercise(local.repositories.exercises, failing, {
    name: 'Squat',
    media: photo('a.jpg')
  })

  await expect(
    saveExercise(local.repositories.exercises, failing, {
      id: squat.id,
      name: 'Squat',
      media: null
    })
  ).resolves.toMatchObject({ media: undefined })
  expect(failing).toHaveBeenCalledOnce()
  await local.close()
})
