import { beforeEach, describe, expect, it, vi } from 'vitest'

import { MediaSweep } from '@/components/media/MediaSweep'

const store = vi.hoisted(() => ({ state: { status: 'loading' } as unknown }))
const files = vi.hoisted(() => ({
  listMediaFiles: vi.fn(() => ['squat.jpg', 'orphan.jpg']),
  deleteMediaFileNamed: vi.fn()
}))

vi.mock('react', async importOriginal => ({
  ...((await importOriginal()) as object),
  useEffect: (effect: () => void) => effect()
}))
vi.mock('@/context/RepositoryContext', () => ({
  useLocalStoreState: () => store.state
}))
vi.mock('@/lib/mediaFiles', () => files)

const ready = {
  status: 'ready',
  repositories: {
    exercises: {
      list: async () => [
        { name: 'Squat', media: { kind: 'photo', fileName: 'squat.jpg' } }
      ]
    }
  }
}
const deleted = () =>
  files.deleteMediaFileNamed.mock.calls.map(([name]) => name as string)

beforeEach(() => {
  files.deleteMediaFileNamed.mockClear()
})

describe('MediaSweep', () => {
  it('waits for the LocalStore to open', async () => {
    store.state = { status: 'loading' }
    MediaSweep()

    await new Promise(resolve => setTimeout(resolve, 0))
    expect(deleted()).toEqual([])
  })

  it('deletes the files listed at launch that no Exercise references', async () => {
    store.state = ready
    MediaSweep()

    await vi.waitFor(() => expect(deleted()).toEqual(['orphan.jpg']))
  })
})
