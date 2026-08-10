/**
 * Runs the shared driver conformance suite against the `expo-sqlite` adapter.
 *
 * The native module is replaced by `__mocks__/expo-sqlite.ts` — a real SQLite
 * engine behind expo's API — so what is under test here is our adapter's
 * mapping onto that API, verified by exactly the same tests as the memory
 * driver.
 */

import { createSQLiteDriver } from '@/lib/db/drivers/sqlite'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { describeDriverContract } from './driverContract'

vi.mock('expo-sqlite', () => import('@/__mocks__/expo-sqlite'))

const { __resetSQLiteMock } = await import('@/__mocks__/expo-sqlite')

let dbCount = 0
const nextDatabaseName = () => `contract-${dbCount++}.db`

describeDriverContract('expo-sqlite', () =>
  createSQLiteDriver(nextDatabaseName())
)

describe('expo-sqlite driver', () => {
  afterEach(() => {
    __resetSQLiteMock()
  })

  it('names itself after the engine it wraps', async () => {
    const driver = await createSQLiteDriver(nextDatabaseName())
    expect(driver.name).toBe('expo-sqlite')
    await driver.close()
  })

  it('reaches the same database when a name is reopened', async () => {
    const name = nextDatabaseName()

    const first = await createSQLiteDriver(name)
    await first.script('CREATE TABLE thing (id TEXT);')
    await first.exec('INSERT INTO thing (id) VALUES (?)', ['a'])

    const second = await createSQLiteDriver(name)
    expect(await second.query('SELECT id FROM thing')).toEqual([{ id: 'a' }])
  })

  it('enforces foreign keys', async () => {
    const driver = await createSQLiteDriver(nextDatabaseName())
    await driver.script(`
      CREATE TABLE parent (id TEXT PRIMARY KEY NOT NULL);
      CREATE TABLE child (
        id TEXT PRIMARY KEY NOT NULL,
        parent_id TEXT NOT NULL REFERENCES parent (id)
      );
    `)

    await expect(
      driver.exec('INSERT INTO child (id, parent_id) VALUES (?, ?)', [
        'c',
        'absent'
      ])
    ).rejects.toThrow()

    await driver.close()
  })
})
