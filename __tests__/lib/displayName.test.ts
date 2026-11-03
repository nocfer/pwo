import { readDisplayName, saveDisplayName } from '@/lib/displayName'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  createTestLocalStore,
  type TestLocalStore
} from '../helpers/localStore'

let test: TestLocalStore

beforeEach(async () => {
  test = await createTestLocalStore()
})

afterEach(async () => {
  await test.close()
})

describe('display name', () => {
  it('is "Athlete" until the user picks one', async () => {
    expect(await readDisplayName(test.repositories.meta)).toBe('Athlete')
  })

  it('reads back what was saved', async () => {
    await saveDisplayName(test.repositories.meta, 'Nando')

    expect(await readDisplayName(test.repositories.meta)).toBe('Nando')
  })

  it('drops surrounding whitespace', async () => {
    await saveDisplayName(test.repositories.meta, '  Nando ')

    expect(await readDisplayName(test.repositories.meta)).toBe('Nando')
  })

  it('falls back to the default when cleared', async () => {
    await saveDisplayName(test.repositories.meta, 'Nando')
    await saveDisplayName(test.repositories.meta, '   ')

    expect(await readDisplayName(test.repositories.meta)).toBe('Athlete')
  })

  it('tells readers when it changes', async () => {
    const listener = vi.fn()
    test.repositories.meta.subscribe(listener)

    await saveDisplayName(test.repositories.meta, 'Nando')

    expect(listener).toHaveBeenCalledOnce()
  })
})
