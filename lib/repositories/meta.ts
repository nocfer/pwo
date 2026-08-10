/**
 * The LocalStore's own bookkeeping — small, entity-agnostic values that must
 * stay transactionally consistent with the data beside them (the sync cursor of
 * ADR-0003, the device-local owner id of ADR-0001). MMKV is deliberately not
 * used for these: a cursor that commits without the rows it describes loses
 * data.
 */

import type { Driver } from '@/lib/db/driver'

export interface MetaRepository {
  /** The stored value, or `null` when the key was never set. */
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
}

export function createMetaRepository(driver: Driver): MetaRepository {
  return {
    async get(key) {
      const [row] = await driver.query<{ value: string }>(
        'SELECT value FROM meta WHERE key = ?',
        [key]
      )
      return row?.value ?? null
    },

    async set(key, value) {
      await driver.exec(
        `INSERT INTO meta (key, value) VALUES (?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
        [key, value]
      )
    },

    async remove(key) {
      await driver.exec('DELETE FROM meta WHERE key = ?', [key])
    }
  }
}
