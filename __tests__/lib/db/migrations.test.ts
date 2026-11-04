import type { Driver } from '@/lib/db/driver'
import { createMemoryDriver } from '@/lib/db/drivers/memory'
import {
  MIGRATIONS,
  MigrationError,
  migrate,
  schemaVersion,
  type Migration
} from '@/lib/db/migrations'
import { afterEach, describe, expect, it } from 'vitest'

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const drivers: Driver[] = []

function driver(): Driver {
  const created = createMemoryDriver()
  drivers.push(created)
  return created
}

afterEach(async () => {
  await Promise.all(drivers.splice(0).map(d => d.close()))
})

const createWidgets: Migration = {
  version: 1,
  name: 'widgets',
  up: tx => tx.script('CREATE TABLE widget (id TEXT PRIMARY KEY NOT NULL);')
}

const addWidgetLabel: Migration = {
  version: 2,
  name: 'widget-label',
  up: tx =>
    tx.script("ALTER TABLE widget ADD COLUMN label TEXT NOT NULL DEFAULT '';")
}

const createGadgets: Migration = {
  version: 3,
  name: 'gadgets',
  up: tx => tx.script('CREATE TABLE gadget (id TEXT PRIMARY KEY NOT NULL);')
}

const broken: Migration = {
  version: 3,
  name: 'broken',
  up: tx => tx.script('CREATE TABLE gadget (this is not sql);')
}

/** Every table SQLite holds, bookkeeping included. */
async function tableNames(target: Driver): Promise<string[]> {
  const rows = await target.query<{ name: string }>(
    `SELECT name FROM sqlite_master
     WHERE type = 'table' AND name NOT LIKE 'sqlite_%'
     ORDER BY name`
  )
  return rows.map(row => row.name)
}

/** The schema as SQLite itself sees it, ignoring the migration bookkeeping. */
async function schemaOf(target: Driver): Promise<unknown[]> {
  return target.query(
    `SELECT type, name, sql FROM sqlite_master
     WHERE name NOT LIKE 'sqlite_%' AND name != 'schema_migrations'
     ORDER BY type, name`
  )
}

// ---------------------------------------------------------------------------
// Fresh install
// ---------------------------------------------------------------------------

describe('migrate — fresh install', () => {
  it('applies every migration in order and reports what it did', async () => {
    const store = driver()

    const result = await migrate(store, [createWidgets, addWidgetLabel])

    expect(result).toEqual({ from: 0, to: 2, applied: [1, 2] })
    expect(await schemaVersion(store)).toBe(2)
  })

  it('records each applied migration', async () => {
    const store = driver()

    await migrate(store, [createWidgets, addWidgetLabel])

    const rows = await store.query<{ version: number; name: string }>(
      'SELECT version, name FROM schema_migrations ORDER BY version'
    )
    expect(rows).toEqual([
      { version: 1, name: 'widgets' },
      { version: 2, name: 'widget-label' }
    ])
  })

  it('stamps when each migration was applied', async () => {
    const store = driver()

    await migrate(store, [createWidgets])

    const [row] = await store.query<{ applied_at: number }>(
      'SELECT applied_at FROM schema_migrations'
    )
    expect(row.applied_at).toBeGreaterThan(0)
  })

  it('is a no-op when run again', async () => {
    const store = driver()
    await migrate(store, [createWidgets, addWidgetLabel])

    const result = await migrate(store, [createWidgets, addWidgetLabel])

    expect(result).toEqual({ from: 2, to: 2, applied: [] })
  })

  it('reports version 0 for a store it has never touched', async () => {
    expect(await schemaVersion(driver())).toBe(0)
  })
})

// ---------------------------------------------------------------------------
// Upgrade
// ---------------------------------------------------------------------------

describe('migrate — upgrade', () => {
  it('reaches the same schema as a fresh install', async () => {
    const all = [createWidgets, addWidgetLabel, createGadgets]

    const upgraded = driver()
    await migrate(upgraded, [createWidgets])
    const result = await migrate(upgraded, all)

    const fresh = driver()
    await migrate(fresh, all)

    expect(result).toEqual({ from: 1, to: 3, applied: [2, 3] })
    expect(await schemaOf(upgraded)).toEqual(await schemaOf(fresh))
    expect(await schemaVersion(upgraded)).toBe(await schemaVersion(fresh))
  })

  it('refuses a store written by a newer app version', async () => {
    const store = driver()
    await migrate(store, [createWidgets, addWidgetLabel, createGadgets])

    await expect(
      migrate(store, [createWidgets, addWidgetLabel])
    ).rejects.toThrow(MigrationError)
    // Left alone rather than downgraded.
    expect(await schemaVersion(store)).toBe(3)
  })
})

// ---------------------------------------------------------------------------
// Failure
// ---------------------------------------------------------------------------

describe('migrate — failure', () => {
  it('leaves the store untouched rather than half-migrated', async () => {
    const store = driver()
    await migrate(store, [createWidgets])
    const before = await schemaOf(store)

    await expect(
      migrate(store, [createWidgets, addWidgetLabel, broken])
    ).rejects.toThrow(MigrationError)

    expect(await schemaVersion(store)).toBe(1)
    expect(await schemaOf(store)).toEqual(before)
  })

  it('leaves a fresh store empty when the first migration fails', async () => {
    const store = driver()

    await expect(migrate(store, [broken])).rejects.toThrow(MigrationError)

    expect(await schemaVersion(store)).toBe(0)
    expect(await schemaOf(store)).toEqual([])
    // Not even the bookkeeping table — `schemaOf` filters that out, so ask
    // SQLite directly. An untouched store means untouched.
    expect(await tableNames(store)).toEqual([])
  })

  it('names the migration that failed and keeps the cause', async () => {
    const store = driver()

    const error = await migrate(store, [createWidgets, broken]).catch(e => e)

    expect(error).toBeInstanceOf(MigrationError)
    expect(error.version).toBe(3)
    expect(error.message).toContain('broken')
    expect(error.cause).toBeInstanceOf(Error)
  })

  it('stays usable after a failed migration', async () => {
    const store = driver()
    await expect(migrate(store, [createWidgets, broken])).rejects.toThrow()

    const result = await migrate(store, [createWidgets])

    expect(result).toEqual({ from: 0, to: 1, applied: [1] })
  })
})

// ---------------------------------------------------------------------------
// Bad migration lists — rejected before the store is touched
// ---------------------------------------------------------------------------

describe('migrate — invalid migration list', () => {
  const bad: [string, Migration[]][] = [
    ['duplicate versions', [createWidgets, { ...addWidgetLabel, version: 1 }]],
    ['out of order versions', [addWidgetLabel, createWidgets]],
    ['a non-positive version', [{ ...createWidgets, version: 0 }]],
    ['a non-integer version', [{ ...createWidgets, version: 1.5 }]]
  ]

  it.each(bad)('rejects %s', async (_label, list) => {
    const store = driver()

    await expect(migrate(store, list)).rejects.toThrow(MigrationError)

    // Not even the bookkeeping table exists yet.
    expect(await schemaOf(store)).toEqual([])
    await expect(
      store.query('SELECT version FROM schema_migrations')
    ).rejects.toThrow()
  })
})

// ---------------------------------------------------------------------------
// The real migration list
// ---------------------------------------------------------------------------

describe('MIGRATIONS', () => {
  it('is a valid list that applies to an empty store', async () => {
    const store = driver()

    const result = await migrate(store)

    expect(result.from).toBe(0)
    expect(result.to).toBe(MIGRATIONS[MIGRATIONS.length - 1].version)
    expect(result.applied).toEqual(MIGRATIONS.map(m => m.version))
  })

  it('creates the meta table', async () => {
    const store = driver()
    await migrate(store)

    await store.exec('INSERT INTO meta (key, value) VALUES (?, ?)', ['k', 'v'])

    expect(await store.query('SELECT key, value FROM meta')).toEqual([
      { key: 'k', value: 'v' }
    ])
  })

  it('gives Exercises stored before Media none, and refuses an unknown kind', async () => {
    const store = driver()
    const media = MIGRATIONS.findIndex(m => m.name === 'exercise-media')
    await migrate(store, MIGRATIONS.slice(0, media))
    await store.exec(
      `INSERT INTO exercises (id, name, created_at, updated_at)
       VALUES ('squat', 'Squat', '2026-11-01', '2026-11-01')`
    )

    await migrate(store)

    expect(
      await store.query(
        'SELECT name, media_kind, media_file, media_duration_seconds FROM exercises'
      )
    ).toEqual([
      {
        name: 'Squat',
        media_kind: null,
        media_file: null,
        media_duration_seconds: null
      }
    ])
    await expect(
      store.exec("UPDATE exercises SET media_kind = 'audio'")
    ).rejects.toThrow()
  })
})
