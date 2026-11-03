/**
 * The device driver — `expo-sqlite` on native, and on web behind the same seam
 * (see docs/adr/0004-sqlite-on-every-platform-including-web.md).
 *
 * Thin on purpose: everything interesting about a Driver (serialisation,
 * transaction control) lives in `base.ts`, so this file is only the mapping
 * from the Driver contract onto `expo-sqlite`'s API.
 */

import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite'

import type { Driver, ExecResult, Row } from '@/lib/db/driver'
import { createDriver, type DriverOps } from '@/lib/db/drivers/base'

/** The file the LocalStore lives in. Never versioned — migrations handle change. */
export const LOCAL_STORE_DATABASE_NAME = 'pwo-localstore.db'

export async function createSQLiteDriver(
  databaseName: string = LOCAL_STORE_DATABASE_NAME
): Promise<Driver> {
  const db: SQLiteDatabase = await openDatabaseAsync(databaseName)

  // WAL keeps a reader (an aggregate query) from blocking the writer (a set
  // being logged); on web the OPFS VFS has no shared memory, so it stays in
  // `delete` mode. Foreign keys are off by default in SQLite and the schema
  // relies on them.
  await db.execAsync('PRAGMA journal_mode = WAL;')
  await db.execAsync('PRAGMA foreign_keys = ON;')

  const ops: DriverOps = {
    query: (sql, params) => db.getAllAsync<Row>(sql, [...params]),

    exec: async (sql, params): Promise<ExecResult> => {
      const result = await db.runAsync(sql, [...params])
      return {
        rowsAffected: result.changes,
        lastInsertRowId: result.lastInsertRowId
      }
    },

    script: sql => db.execAsync(sql),

    close: () => db.closeAsync()
  }

  return createDriver('expo-sqlite', ops)
}
