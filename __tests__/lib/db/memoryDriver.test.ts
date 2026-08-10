import { createMemoryDriver } from '@/lib/db/drivers/memory'
import { describe, expect, it } from 'vitest'

import { describeDriverContract } from './driverContract'

describeDriverContract('memory (node:sqlite)', async () => createMemoryDriver())

describe('memory driver', () => {
  it('gives every instance its own database', async () => {
    const a = createMemoryDriver()
    const b = createMemoryDriver()
    await a.script('CREATE TABLE only_in_a (id TEXT);')

    await expect(b.query('SELECT id FROM only_in_a')).rejects.toThrow()

    await a.close()
    await b.close()
  })

  it('enforces foreign keys', async () => {
    const driver = createMemoryDriver()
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
