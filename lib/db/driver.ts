/**
 * The driver seam.
 *
 * A Driver is the only thing in the app that knows how SQL gets executed. Above
 * it sit Repositories (the app-facing contract); below it sit concrete engines —
 * `expo-sqlite` on device and on web, `node:sqlite` in tests.
 *
 * Deliberately narrow: query, exec, script, transaction, close. Anything a
 * driver could plausibly disagree about (row shape, parameter binding,
 * transaction atomicity) is pinned down here and verified by the shared
 * conformance suite in `__tests__/lib/db/driverContract.ts`, so swapping the
 * engine underneath cannot change behaviour above.
 *
 * See docs/adr/0004-sqlite-on-every-platform-including-web.md.
 */

/** Everything SQLite can hold. Booleans are stored as 0/1 by Repositories. */
export type SqlValue = string | number | null | Uint8Array

/** `?, ?, …`, one placeholder per value. */
export const placeholders = (values: readonly unknown[]) =>
  values.map(() => '?').join(', ')

/** One row as returned by a query — column name to value. */
export type Row = Record<string, SqlValue>

export type ExecResult = {
  /** Rows inserted, updated or deleted by the statement. */
  rowsAffected: number
  /** Rowid of the last inserted row, or 0 when nothing was inserted. */
  lastInsertRowId: number
}

/**
 * The operations available both on a Driver and inside a transaction.
 *
 * Not re-entrant: a transaction cannot open another transaction, which is why
 * `transaction` lives on Driver rather than here.
 */
export interface DriverHandle {
  /** Runs a single statement and returns its rows. */
  query<T extends Row = Row>(
    sql: string,
    params?: readonly SqlValue[]
  ): Promise<T[]>

  /** Runs a single statement that returns no rows. */
  exec(sql: string, params?: readonly SqlValue[]): Promise<ExecResult>

  /**
   * Runs one or more `;`-separated statements with no parameters — for DDL.
   * Must not contain transaction control statements; use `transaction`.
   */
  script(sql: string): Promise<void>
}

export interface Driver extends DriverHandle {
  /** Identifies the engine in logs and test output, e.g. `expo-sqlite`. */
  readonly name: string

  /**
   * Runs `fn` inside a single transaction, serialised against every other
   * operation on this Driver. Commits on resolve, rolls back on throw and
   * re-throws. The `tx` handle stops working once `fn` settles.
   *
   * Because the transaction holds the Driver for its whole body, `fn` must
   * reach the database only through `tx` — calling back into the Driver from
   * inside it waits on a lock the transaction itself is holding.
   */
  transaction<T>(fn: (tx: DriverHandle) => Promise<T>): Promise<T>

  close(): Promise<void>
}
