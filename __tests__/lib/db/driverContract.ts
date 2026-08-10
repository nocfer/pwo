/**
 * The shared driver conformance suite.
 *
 * Every Driver implementation is run through exactly these tests, so "swap the
 * engine, keep the behaviour" is a checked claim rather than a hope. Call it
 * once per implementation from a `*.test.ts` file.
 */

import type { Driver } from '@/lib/db/driver'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

export function describeDriverContract(
  label: string,
  createDriver: () => Promise<Driver>
): void {
  describe(`Driver contract — ${label}`, () => {
    let driver: Driver

    beforeEach(async () => {
      driver = await createDriver()
      await driver.script(
        `CREATE TABLE thing (
           id TEXT PRIMARY KEY NOT NULL,
           label TEXT NOT NULL,
           count INTEGER NOT NULL DEFAULT 0
         );`
      )
    })

    afterEach(async () => {
      await driver.close()
    })

    it('names its engine', () => {
      expect(driver.name).toBeTypeOf('string')
      expect(driver.name.length).toBeGreaterThan(0)
    })

    // -----------------------------------------------------------------------
    // query / exec
    // -----------------------------------------------------------------------

    it('returns rows as plain objects keyed by column name', async () => {
      await driver.exec(
        'INSERT INTO thing (id, label, count) VALUES (?, ?, ?)',
        ['a', 'Alpha', 3]
      )

      const rows = await driver.query('SELECT id, label, count FROM thing')

      expect(rows).toEqual([{ id: 'a', label: 'Alpha', count: 3 }])
    })

    it('returns an empty array when nothing matches', async () => {
      expect(
        await driver.query('SELECT id FROM thing WHERE id = ?', ['nope'])
      ).toEqual([])
    })

    it('binds positional parameters rather than interpolating them', async () => {
      // A value that would end the statement early if it were interpolated.
      const hostile = "'; DROP TABLE thing; --"
      await driver.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
        'a',
        hostile
      ])

      const rows = await driver.query<{ label: string }>(
        'SELECT label FROM thing WHERE id = ?',
        ['a']
      )

      expect(rows[0].label).toBe(hostile)
    })

    it('round-trips nulls and blobs', async () => {
      await driver.script(
        'CREATE TABLE blobby (id TEXT, bytes BLOB, gap TEXT);'
      )
      await driver.exec(
        'INSERT INTO blobby (id, bytes, gap) VALUES (?, ?, ?)',
        ['a', new Uint8Array([1, 2, 250]), null]
      )

      const [row] = await driver.query<{ bytes: Uint8Array; gap: null }>(
        'SELECT bytes, gap FROM blobby'
      )

      expect(Array.from(row.bytes)).toEqual([1, 2, 250])
      expect(row.gap).toBeNull()
    })

    it('reports rows affected by writes', async () => {
      await driver.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
        'a',
        'Alpha'
      ])
      await driver.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
        'b',
        'Beta'
      ])

      const updated = await driver.exec('UPDATE thing SET count = 1')
      expect(updated.rowsAffected).toBe(2)

      const deleted = await driver.exec('DELETE FROM thing WHERE id = ?', ['a'])
      expect(deleted.rowsAffected).toBe(1)

      const missed = await driver.exec('DELETE FROM thing WHERE id = ?', ['zz'])
      expect(missed.rowsAffected).toBe(0)
    })

    it('reports the last inserted rowid', async () => {
      await driver.script(
        'CREATE TABLE counted (id INTEGER PRIMARY KEY AUTOINCREMENT, label TEXT);'
      )

      const first = await driver.exec(
        'INSERT INTO counted (label) VALUES (?)',
        ['one']
      )
      const second = await driver.exec(
        'INSERT INTO counted (label) VALUES (?)',
        ['two']
      )

      expect(first.lastInsertRowId).toBe(1)
      expect(second.lastInsertRowId).toBe(2)
    })

    it('rejects when a statement is invalid', async () => {
      await expect(driver.query('SELECT * FROM absent')).rejects.toThrow()
      await expect(driver.exec('NOT SQL AT ALL')).rejects.toThrow()
    })

    it('rejects a constraint violation without losing earlier writes', async () => {
      await driver.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
        'a',
        'Alpha'
      ])

      await expect(
        driver.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
          'a',
          'Again'
        ])
      ).rejects.toThrow()

      expect(await driver.query('SELECT id FROM thing')).toEqual([{ id: 'a' }])
    })

    // -----------------------------------------------------------------------
    // script
    // -----------------------------------------------------------------------

    it('runs several statements in one script', async () => {
      await driver.script(`
        INSERT INTO thing (id, label) VALUES ('a', 'Alpha');
        INSERT INTO thing (id, label) VALUES ('b', 'Beta');
      `)

      const rows = await driver.query<{ id: string }>(
        'SELECT id FROM thing ORDER BY id'
      )
      expect(rows.map(r => r.id)).toEqual(['a', 'b'])
    })

    // -----------------------------------------------------------------------
    // transaction
    // -----------------------------------------------------------------------

    it('commits work done inside a transaction', async () => {
      const result = await driver.transaction(async tx => {
        await tx.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
          'a',
          'Alpha'
        ])
        const rows = await tx.query<{ label: string }>(
          'SELECT label FROM thing WHERE id = ?',
          ['a']
        )
        return rows[0].label
      })

      expect(result).toBe('Alpha')
      expect(await driver.query('SELECT id FROM thing')).toEqual([{ id: 'a' }])
    })

    it('rolls back every statement when the body throws', async () => {
      await expect(
        driver.transaction(async tx => {
          await tx.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
            'a',
            'Alpha'
          ])
          await tx.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
            'b',
            'Beta'
          ])
          throw new Error('boom')
        })
      ).rejects.toThrow('boom')

      expect(await driver.query('SELECT id FROM thing')).toEqual([])
    })

    it('rolls back DDL as well as data', async () => {
      await expect(
        driver.transaction(async tx => {
          await tx.script('CREATE TABLE ephemeral (id TEXT);')
          throw new Error('boom')
        })
      ).rejects.toThrow('boom')

      await expect(driver.query('SELECT id FROM ephemeral')).rejects.toThrow()
    })

    it('stays usable after a rolled-back transaction', async () => {
      await expect(
        driver.transaction(async () => {
          throw new Error('boom')
        })
      ).rejects.toThrow('boom')

      await driver.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
        'a',
        'Alpha'
      ])
      expect(await driver.query('SELECT id FROM thing')).toEqual([{ id: 'a' }])
    })

    it('serialises a concurrent write against an in-flight transaction', async () => {
      // The bare exec is issued while the transaction is mid-flight. If it were
      // to land inside the transaction it would be rolled back with it.
      const rolledBack = driver
        .transaction(async tx => {
          await tx.exec('INSERT INTO thing (id, label) VALUES (?, ?)', [
            'inside',
            'Inside'
          ])
          await Promise.resolve()
          throw new Error('boom')
        })
        .catch(() => 'rolled back')

      const outside = driver.exec(
        'INSERT INTO thing (id, label) VALUES (?, ?)',
        ['outside', 'Outside']
      )

      expect(await rolledBack).toBe('rolled back')
      await outside

      const rows = await driver.query<{ id: string }>('SELECT id FROM thing')
      expect(rows.map(r => r.id)).toEqual(['outside'])
    })

    it('serialises overlapping transactions', async () => {
      await driver.exec(
        'INSERT INTO thing (id, label, count) VALUES (?, ?, ?)',
        ['a', 'Alpha', 0]
      )

      const bump = () =>
        driver.transaction(async tx => {
          const [row] = await tx.query<{ count: number }>(
            'SELECT count FROM thing WHERE id = ?',
            ['a']
          )
          await tx.exec('UPDATE thing SET count = ? WHERE id = ?', [
            row.count + 1,
            'a'
          ])
        })

      await Promise.all([bump(), bump(), bump()])

      const [row] = await driver.query<{ count: number }>(
        'SELECT count FROM thing WHERE id = ?',
        ['a']
      )
      expect(row.count).toBe(3)
    })
  })
}
