/**
 * The LocalStore's own key/value bookkeeping: small, entity-agnostic values
 * such as the display name. It signals readers after every write.
 */

import type { Driver } from '@/lib/db/driver'
import { createChangeSignal } from '@/lib/repositories/changes'

export function createMetaRepository(
  driver: Driver,
  changes = createChangeSignal()
) {
  return {
    subscribe: changes.subscribe,

    /** The stored value, or `null` when the key was never set. */
    async get(key: string): Promise<string | null> {
      const [row] = await driver.query<{ value: string }>(
        'SELECT value FROM meta WHERE key = ?',
        [key]
      )
      return row?.value ?? null
    },

    async set(key: string, value: string): Promise<void> {
      await driver.exec(
        `INSERT INTO meta (key, value) VALUES (?, ?)
         ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
        [key, value]
      )
      changes.notify()
    },

    async remove(key: string): Promise<void> {
      await driver.exec('DELETE FROM meta WHERE key = ?', [key])
      changes.notify()
    }
  }
}

export type MetaRepository = ReturnType<typeof createMetaRepository>
