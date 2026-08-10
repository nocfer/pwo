/**
 * Everything the Driver contract needs that is not engine-specific:
 * serialisation and transaction control.
 *
 * A concrete driver supplies four primitives (query, exec, script, close) and
 * this wraps them, so `expo-sqlite`, `node:sqlite` and any future engine get
 * identical transaction semantics rather than each engine's own flavour.
 */

import type {
  Driver,
  DriverHandle,
  ExecResult,
  Row,
  SqlValue
} from '@/lib/db/driver'
import { createMutex } from '@/lib/db/mutex'

/** The engine-specific half of a driver. Never serialised — `createDriver` does that. */
export type DriverOps = {
  query(sql: string, params: readonly SqlValue[]): Promise<Row[]>
  exec(sql: string, params: readonly SqlValue[]): Promise<ExecResult>
  script(sql: string): Promise<void>
  close(): Promise<void>
}

export function createDriver(name: string, ops: DriverOps): Driver {
  const lock = createMutex()

  /** The ops as a handle, with the contract's defaults but no serialisation. */
  const unlocked: DriverHandle = {
    query: <T extends Row = Row>(
      sql: string,
      params: readonly SqlValue[] = []
    ) => ops.query(sql, params) as Promise<T[]>,
    exec: (sql, params = []) => ops.exec(sql, params),
    script: sql => ops.script(sql)
  }

  /**
   * `unlocked` behind a switch that can be flipped off. A transaction revokes
   * its handle when it settles, so a statement leaked out of the body (a
   * dangling promise, a stored reference) fails loudly instead of running
   * outside any transaction.
   */
  function revocable(): { tx: DriverHandle; revoke: () => void } {
    let live = true
    const guard = () => {
      if (!live) {
        throw new Error('Transaction handle used after the transaction ended')
      }
    }

    return {
      tx: {
        query: <T extends Row = Row>(
          sql: string,
          params?: readonly SqlValue[]
        ) => {
          guard()
          return unlocked.query<T>(sql, params)
        },
        exec: (sql, params) => {
          guard()
          return unlocked.exec(sql, params)
        },
        script: sql => {
          guard()
          return unlocked.script(sql)
        }
      },
      revoke: () => {
        live = false
      }
    }
  }

  return {
    name,

    query: <T extends Row = Row>(sql: string, params?: readonly SqlValue[]) =>
      lock(() => unlocked.query<T>(sql, params)),

    exec: (sql, params) => lock(() => unlocked.exec(sql, params)),

    script: sql => lock(() => unlocked.script(sql)),

    transaction<T>(fn: (tx: DriverHandle) => Promise<T>): Promise<T> {
      return lock(async () => {
        const { tx, revoke } = revocable()
        await unlocked.script('BEGIN IMMEDIATE')
        try {
          const result = await fn(tx)
          await unlocked.script('COMMIT')
          return result
        } catch (error) {
          // A failed COMMIT may already have unwound the transaction, so a
          // failing ROLLBACK must not mask the original error.
          await unlocked.script('ROLLBACK').catch(() => undefined)
          throw error
        } finally {
          revoke()
        }
      })
    },

    close: () => lock(() => ops.close())
  }
}
