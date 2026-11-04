/**
 * Versioned schema migrations for the LocalStore.
 *
 * The LocalStore holds the only copy of a detached user's data (ADR-0001), so
 * schema change has to be safe from the first release: every migration is
 * numbered, applied once, recorded, and — crucially — the whole pending batch
 * runs in a single transaction. A failure leaves the store exactly as it was
 * rather than half-migrated.
 *
 * Driver-agnostic on purpose: replacing the engine (ADR-0004 anticipates
 * replacing the web driver) must not mean rewriting migrations.
 */

import type { Driver, DriverHandle } from '@/lib/db/driver'

export type Migration = {
  /** Positive integer, unique, ascending across the list. Never reused. */
  version: number
  /** Short human name, recorded alongside the version for debugging. */
  name: string
  /** Applies the change. Runs inside the batch transaction — never commits. */
  up(tx: DriverHandle): Promise<void>
}

export type MigrateResult = {
  /** Schema version before this run. 0 for a fresh install. */
  from: number
  /** Schema version after this run. */
  to: number
  /** Versions applied by this run, in the order they were applied. */
  applied: number[]
}

export class MigrationError extends Error {
  /** The migration that failed, or `null` when the list itself was rejected. */
  readonly version: number | null

  constructor(
    message: string,
    options: { version?: number | null; cause?: unknown } = {}
  ) {
    super(message, { cause: options.cause })
    this.name = 'MigrationError'
    this.version = options.version ?? null
  }
}

// ---------------------------------------------------------------------------
// The migration list
// ---------------------------------------------------------------------------

/**
 * Append only. Never edit an applied migration — installs in the wild have
 * already run it, so a change to it would only affect fresh installs and the
 * two would silently diverge.
 */
export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'meta',
    up: tx =>
      tx.script(
        `CREATE TABLE meta (
           key TEXT PRIMARY KEY NOT NULL,
           value TEXT NOT NULL
         );`
      )
  },
  {
    version: 2,
    name: 'exercises',
    up: tx =>
      tx.script(
        `CREATE TABLE exercises (
           id TEXT PRIMARY KEY NOT NULL,
           name TEXT NOT NULL,
           category TEXT,
           icon TEXT,
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
         );
         CREATE UNIQUE INDEX exercises_name ON exercises (name COLLATE NOCASE);`
      )
  },
  {
    version: 3,
    name: 'programs',
    up: tx =>
      tx.script(
        `CREATE TABLE programs (
           id TEXT PRIMARY KEY NOT NULL,
           name TEXT NOT NULL,
           description TEXT,
           initial_warmup_seconds INTEGER,
           default_rest_seconds INTEGER,
           created_at TEXT NOT NULL,
           updated_at TEXT NOT NULL
         );
         CREATE TABLE program_blocks (
           program_id TEXT NOT NULL REFERENCES programs (id) ON DELETE CASCADE,
           position INTEGER NOT NULL,
           exercise_id TEXT NOT NULL REFERENCES exercises (id),
           sets INTEGER,
           target_reps TEXT,
           rest_between_sets TEXT,
           duration_seconds INTEGER,
           note TEXT,
           PRIMARY KEY (program_id, position)
         );
         CREATE INDEX program_blocks_exercise ON program_blocks (exercise_id);`
      )
  },
  {
    version: 4,
    name: 'logs',
    up: tx =>
      tx.script(
        `CREATE TABLE logs (
           id TEXT PRIMARY KEY NOT NULL,
           program_id TEXT NOT NULL,
           program_name TEXT NOT NULL,
           started_at TEXT NOT NULL,
           completed_at TEXT NOT NULL
         );
         CREATE INDEX logs_completed_at ON logs (completed_at);
         CREATE TABLE log_sets (
           log_id TEXT NOT NULL REFERENCES logs (id),
           position INTEGER NOT NULL,
           exercise_id TEXT NOT NULL,
           exercise_name TEXT NOT NULL,
           weight REAL,
           reps INTEGER,
           duration_seconds INTEGER,
           completed_at TEXT NOT NULL,
           PRIMARY KEY (log_id, position),
           CHECK ((reps IS NULL) = (weight IS NULL)),
           CHECK ((reps IS NULL) <> (duration_seconds IS NULL))
         );
         CREATE INDEX log_sets_exercise ON log_sets (exercise_id, completed_at);`
      )
  },
  {
    version: 5,
    name: 'exercise-media',
    up: tx =>
      tx.script(
        `ALTER TABLE exercises ADD COLUMN media_kind TEXT
           CHECK (media_kind IN ('photo', 'video'));
         ALTER TABLE exercises ADD COLUMN media_file TEXT;
         ALTER TABLE exercises ADD COLUMN media_duration_seconds INTEGER;`
      )
  }
]

// ---------------------------------------------------------------------------
// Runner
// ---------------------------------------------------------------------------

/** Created inside the batch transaction, so it rolls back with a failed batch. */
const BOOKKEEPING_TABLE = `
  CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    applied_at INTEGER NOT NULL
  );
`

/** The highest applied version, or 0 if the store has never been migrated. */
export async function schemaVersion(driver: Driver): Promise<number> {
  const [table] = await driver.query(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'schema_migrations'"
  )
  if (!table) return 0

  const [row] = await driver.query<{ version: number | null }>(
    'SELECT MAX(version) AS version FROM schema_migrations'
  )
  return row?.version ?? 0
}

/**
 * Brings `driver` up to the newest version in `migrations`, applying only what
 * is missing. Idempotent: safe to call on every startup.
 *
 * @throws MigrationError if the list is malformed, the store is newer than the
 * list (a downgrade), or a migration fails — in which case nothing was applied.
 */
export async function migrate(
  driver: Driver,
  migrations: readonly Migration[] = MIGRATIONS
): Promise<MigrateResult> {
  assertValidList(migrations)

  const from = await schemaVersion(driver)
  const latest = migrations.length
    ? migrations[migrations.length - 1].version
    : 0

  if (from > latest) {
    throw new MigrationError(
      `LocalStore is at schema version ${from} but this build only knows up to ${latest}. ` +
        'It was written by a newer version of the app.',
      { version: from }
    )
  }

  const pending = migrations.filter(migration => migration.version > from)
  if (pending.length === 0) return { from, to: from, applied: [] }

  const appliedAt = Date.now()

  // One transaction for the whole batch — including creating the bookkeeping
  // table. A failure part-way through rolls the store back to `from`, and a
  // failure on a fresh install leaves it with nothing at all, not even the
  // bookkeeping.
  const applied = await driver.transaction(async tx => {
    await tx.script(BOOKKEEPING_TABLE)
    const done: number[] = []
    for (const migration of pending) {
      try {
        await migration.up(tx)
        await tx.exec(
          'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)',
          [migration.version, migration.name, appliedAt]
        )
      } catch (cause) {
        throw new MigrationError(
          `Migration ${migration.version} (${migration.name}) failed; ` +
            `LocalStore left at version ${from}.`,
          { version: migration.version, cause }
        )
      }
      done.push(migration.version)
    }
    return done
  })

  return { from, to: applied[applied.length - 1], applied }
}

function assertValidList(migrations: readonly Migration[]): void {
  let previous = 0
  for (const migration of migrations) {
    const { version, name } = migration
    if (!Number.isInteger(version) || version < 1) {
      throw new MigrationError(
        `Migration "${name}" has version ${version}; versions must be positive integers.`
      )
    }
    if (version <= previous) {
      throw new MigrationError(
        `Migration "${name}" has version ${version}, which does not follow ${previous}; ` +
          'versions must be unique and ascending.'
      )
    }
    previous = version
  }
}
