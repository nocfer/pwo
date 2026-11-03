import { createMemoryDriver } from '@/lib/db/drivers/memory'
import { migrate } from '@/lib/db/migrations'
import {
  createMetaRepository,
  type MetaRepository
} from '@/lib/repositories/meta'
import type { Driver } from '@/lib/db/driver'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

let driver: Driver
let meta: MetaRepository

beforeEach(async () => {
  driver = createMemoryDriver()
  await migrate(driver)
  meta = createMetaRepository(driver)
})

afterEach(async () => {
  await driver.close()
})

describe('MetaRepository', () => {
  it('returns null for a key that was never set', async () => {
    expect(await meta.get('display-name')).toBeNull()
  })

  it('round-trips a value', async () => {
    await meta.set('display-name', 'Ada')

    expect(await meta.get('display-name')).toBe('Ada')
  })

  it('overwrites an existing value', async () => {
    await meta.set('display-name', '1')
    await meta.set('display-name', '2')

    expect(await meta.get('display-name')).toBe('2')
  })

  it('keeps keys independent', async () => {
    await meta.set('a', '1')
    await meta.set('b', '2')

    expect([await meta.get('a'), await meta.get('b')]).toEqual(['1', '2'])
  })

  it('removes a key', async () => {
    await meta.set('a', '1')

    await meta.remove('a')

    expect(await meta.get('a')).toBeNull()
  })

  it('removing an absent key is not an error', async () => {
    await expect(meta.remove('absent')).resolves.toBeUndefined()
  })

  it('stores the empty string as a value rather than as absence', async () => {
    await meta.set('a', '')

    expect(await meta.get('a')).toBe('')
  })
})
