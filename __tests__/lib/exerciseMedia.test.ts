import {
  deleteExercises,
  mediaFileNames,
  photoResize,
  saveExercise,
  sweepMediaFiles,
  thumbnailFileName,
  videoSeconds
} from '@/lib/exerciseMedia'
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

  it('creates nothing and keeps the picked file when the create fails', async () => {
    await expect(
      save({ name: 'Squat', media: photo('../a.jpg') })
    ).rejects.toThrow(/Validation failed/)

    expect(await exercises().list()).toEqual([])
    expect(removed).toEqual([])
    // So Save can be tried again under the same name.
    await expect(save({ name: 'Squat', media: photo('a.jpg') })).resolves
      .toMatchObject({ media: photo('a.jpg') })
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

  it('leaves updatedAt alone when only the Media changed', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-11-01T00:00:00.000Z'))
    const squat = await save({ name: 'Squat', category: 'strength' })
    vi.setSystemTime(new Date('2026-11-02T00:00:00.000Z'))

    await save({
      id: squat.id,
      name: 'Squat',
      category: 'strength',
      media: photo('a.jpg')
    })
    vi.useRealTimers()

    expect((await exercises().list())[0].updatedAt).toBe(squat.updatedAt)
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

describe('deleteExercises', () => {
  it('deletes the Exercises and then their Media files', async () => {
    const squat = await save({ name: 'Squat', media: photo('a.jpg') })
    const lunge = await save({ name: 'Lunge' })
    await save({ name: 'Plank', media: photo('b.jpg') })
    const seen: string[] = []
    exercises().subscribe(() => {
      seen.push(`notified with ${removed.length} removed`)
    })

    await deleteExercises(exercises(), removeFile, [squat.id, lunge.id])

    expect((await exercises().list()).map(e => e.name)).toEqual(['Plank'])
    expect(removed).toEqual(['a.jpg'])
    expect(seen).toEqual(['notified with 0 removed'])
  })

  it('keeps the files when the delete is refused', async () => {
    const squat = await save({ name: 'Squat', media: photo('a.jpg') })
    await local.repositories.programs.create({
      name: 'Leg Day',
      blocks: [{ type: 'exercise', exerciseId: squat.id }]
    })

    await expect(
      deleteExercises(exercises(), removeFile, [squat.id])
    ).rejects.toThrow(/used by "Leg Day"/)

    expect(removed).toEqual([])
  })
})

describe('sweepMediaFiles', () => {
  const deleted: string[] = []
  const deleteFile = (fileName: string) => {
    deleted.push(fileName)
  }
  beforeEach(() => {
    deleted.length = 0
  })

  it('deletes the listed files no Exercise references', async () => {
    await save({ name: 'Squat', media: photo('a.jpg') })
    await save({ name: 'Lunge' })

    await sweepMediaFiles(
      exercises(),
      ['a.jpg', 'orphan.jpg', 'left-by-a-crash.jpg'],
      deleteFile
    )

    expect(deleted).toEqual(['orphan.jpg', 'left-by-a-crash.jpg'])
  })

  it("keeps a video's thumbnail and deletes an orphaned one", async () => {
    await save({
      name: 'Squat',
      media: { kind: 'video', fileName: 'a.mov', durationSeconds: 12 }
    })

    await sweepMediaFiles(
      exercises(),
      ['a.mov', 'a.jpg', 'b.mov', 'b.jpg'],
      deleteFile
    )

    expect(deleted).toEqual(['b.mov', 'b.jpg'])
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

describe('videoSeconds', () => {
  it.each([
    ['a 12 s video', 12_000, 12],
    ['a full 15 s recording that runs a frame over', 15_030, 15],
    ['a 16 s video', 15_600, 'too-long'],
    ['a minute-long video', 60_000, 'too-long'],
    ['a video whose length the picker did not report', null, undefined]
  ])('measures %s', (_, durationMs, seconds) => {
    expect(videoSeconds(durationMs)).toBe(seconds)
  })
})

describe('the files a Media owns', () => {
  const video: ExerciseMedia = {
    kind: 'video',
    fileName: 'a.mov',
    durationSeconds: 12
  }

  it('shows a photo as its own thumbnail', () => {
    expect(thumbnailFileName(photo('a.jpg'))).toBe('a.jpg')
    expect(mediaFileNames(photo('a.jpg'))).toEqual(['a.jpg'])
  })

  it("keeps a video's thumbnail next to it, as a JPEG of the same name", () => {
    expect(thumbnailFileName(video)).toBe('a.jpg')
    expect(mediaFileNames(video)).toEqual(['a.mov', 'a.jpg'])
  })
})
