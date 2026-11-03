/**
 * The LocalStore's own key/value bookkeeping: small, entity-agnostic values
 * such as the display name. It signals readers after every write.
 */

import type { Driver } from '@/lib/db/driver'
import {
  createChangeSignal,
  type Unsubscribe
} from '@/lib/repositories/changes'

export interface MetaRepository {
  /** The stored value, or `null` when the key was never set. */
  get(key: string): Promise<string | null>
  set(key: string, value: string): Promise<void>
  remove(key: string): Promise<void>
  subscribe(listener: () => void): Unsubscribe
}

export function createMetaRepository(
  driver: Driver,
  changes = createChangeSignal()
): MetaRepository {
  return {
    subscribe: changes.subscribe,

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
      changes.notify()
    },

    async remove(key) {
      await driver.exec('DELETE FROM meta WHERE key = ?', [key])
      changes.notify()
    }
  }
}
