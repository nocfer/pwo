/**
 * The in-memory driver — real SQLite, no device.
 *
 * Backed by Node's built-in `node:sqlite`, so the data layer can be tested
 * against the same SQL the device runs without an emulator or a browser (see
 * docs/adr/0004). Test-only by construction: `node:sqlite` does not exist in a
 * React Native or browser runtime, which is why nothing in `lib/db/index.ts`
 * re-exports this module.
 */

import { DatabaseSync } from 'node:sqlite'

import type { Driver, ExecResult, Row } from '@/lib/db/driver'
import { createDriver, type DriverOps } from '@/lib/db/drivers/base'

type SqliteParam = string | number | null | Uint8Array

/**
 * `node:sqlite` returns rows with a null prototype, which compares oddly
 * against plain object literals. Normalise before anything above sees them.
 */
function toRow(raw: unknown): Row {
  return { ...(raw as Row) }
}

export function createMemoryDriver(): Driver {
  const db = new DatabaseSync(':memory:')
  db.exec('PRAGMA foreign_keys = ON')

  const ops: DriverOps = {
    async query(sql, params) {
      const statement = db.prepare(sql)
      return statement.all(...(params as SqliteParam[])).map(toRow)
    },

    async exec(sql, params): Promise<ExecResult> {
      const statement = db.prepare(sql)
      const result = statement.run(...(params as SqliteParam[]))
      return {
        rowsAffected: Number(result.changes),
        lastInsertRowId: Number(result.lastInsertRowid)
      }
    },

    async script(sql) {
      db.exec(sql)
    },

    async close() {
      db.close()
    }
  }

  return createDriver('memory', ops)
}
