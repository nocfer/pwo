/**
 * A stand-in for `expo-sqlite`, backed by `node:sqlite`.
 *
 * The native module cannot load under vitest, but the driver adapter over it
 * (`lib/db/drivers/sqlite.ts`) is ours and worth testing: parameter binding,
 * `changes`/`lastInsertRowId` mapping, and error propagation. Putting a real
 * SQLite engine behind expo's API surface lets the shared driver conformance
 * suite run against that adapter, not just against the memory driver.
 *
 * Only the surface the driver uses is implemented — deliberately, so a driver
 * reaching for more of expo's API fails here instead of drifting untested.
 */

import { DatabaseSync } from 'node:sqlite'

type BindValue = string | number | null | boolean | Uint8Array

/** Databases are keyed by name, so reopening a name reaches the same data. */
const open = new Map<string, DatabaseSync>()

function toBindable(
  params: BindValue[]
): (string | number | null | Uint8Array)[] {
  return params.map(value =>
    typeof value === 'boolean' ? Number(value) : value
  )
}

export type SQLiteDatabase = {
  getAllAsync<T>(source: string, params?: BindValue[]): Promise<T[]>
  runAsync(
    source: string,
    params?: BindValue[]
  ): Promise<{ changes: number; lastInsertRowId: number }>
  execAsync(source: string): Promise<void>
  closeAsync(): Promise<void>
}

export async function openDatabaseAsync(
  databaseName: string
): Promise<SQLiteDatabase> {
  const existing = open.get(databaseName)
  const db = existing ?? new DatabaseSync(':memory:')
  if (!existing) open.set(databaseName, db)

  return {
    async getAllAsync<T>(
      source: string,
      params: BindValue[] = []
    ): Promise<T[]> {
      const rows = db.prepare(source).all(...toBindable(params))
      return rows.map(row => ({ ...row })) as T[]
    },

    async runAsync(source: string, params: BindValue[] = []) {
      const result = db.prepare(source).run(...toBindable(params))
      return {
        changes: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid)
      }
    },

    async execAsync(source: string) {
      db.exec(source)
    },

    async closeAsync() {
      open.delete(databaseName)
      db.close()
    }
  }
}

/** Test-only escape hatch: forget every database this shim is holding. */
export function __resetSQLiteMock(): void {
  for (const db of open.values()) {
    try {
      db.close()
    } catch {
      // Already closed — nothing to do.
    }
  }
  open.clear()
}
