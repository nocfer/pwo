import type { Driver } from '@/lib/db/driver'
import { createMemoryDriver } from '@/lib/db/drivers/memory'
import { openLocalStore } from '@/lib/db/localStore'
import { MigrationError, type Migration } from '@/lib/db/migrations'
import { describe, expect, it, vi } from 'vitest'

const memory = () => async () => createMemoryDriver()

const broken: Migration = {
  version: 1,
  name: 'broken',
  up: tx => tx.script('CREATE TABLE nope (this is not sql);')
}

describe('openLocalStore', () => {
  it('migrates the store it opens', async () => {
    const store = await openLocalStore({ createDriver: memory() })

    expect(store.schemaVersion).toBeGreaterThan(0)

    await store.close()
  })

  it('exposes working Repositories', async () => {
    const store = await openLocalStore({ createDriver: memory() })

    await store.repositories.meta.set('display-name', 'Ada')

    expect(await store.repositories.meta.get('display-name')).toBe('Ada')
    await store.close()
  })

  it('builds the store on the driver the factory returns', async () => {
    const driver: Driver = createMemoryDriver()
    const createDriver = vi.fn(async () => driver)

    const store = await openLocalStore({ createDriver })

    expect(createDriver).toHaveBeenCalledOnce()
    expect(store.driver).toBe(driver)
    await store.close()
  })

  it('closes the driver on close', async () => {
    const driver = createMemoryDriver()
    const store = await openLocalStore({ createDriver: async () => driver })

    await store.close()

    await expect(driver.query('SELECT 1')).rejects.toThrow()
  })

  it('accepts an explicit migration list', async () => {
    const store = await openLocalStore({
      createDriver: memory(),
      migrations: [
        {
          version: 7,
          name: 'widgets',
          up: tx => tx.script('CREATE TABLE widget (id TEXT);')
        }
      ]
    })

    expect(store.schemaVersion).toBe(7)
    await store.close()
  })

  it('fails loudly and closes the driver when migration fails', async () => {
    const driver = createMemoryDriver()
    const close = vi.spyOn(driver, 'close')

    await expect(
      openLocalStore({ createDriver: async () => driver, migrations: [broken] })
    ).rejects.toThrow(MigrationError)

    expect(close).toHaveBeenCalled()
  })
})
