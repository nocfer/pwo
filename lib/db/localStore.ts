/**
 * The composition root of the data layer.
 *
 * One place decides which Driver the LocalStore runs on, brings the schema up to
 * date, and builds the Repositories the app consumes. Everything above it knows
 * only Repositories; everything below it knows only SQL.
 */

import type { Driver } from '@/lib/db/driver'
import { MIGRATIONS, migrate, type Migration } from '@/lib/db/migrations'
import { createRepositories, type Repositories } from '@/lib/repositories'

export type LocalStore = {
  /** The engine underneath. For diagnostics and for later tickets' internals. */
  driver: Driver
  /** The only contract features are allowed to use. */
  repositories: Repositories
  /** Schema version after migration. */
  schemaVersion: number
  close(): Promise<void>
}

export type OpenLocalStoreOptions = {
  /**
   * Builds the Driver to run on. Defaults to `expo-sqlite` on the device;
   * tests pass a factory for the in-memory driver.
   *
   * A factory rather than an instance because the LocalStore owns the Driver's
   * lifecycle — it closes what it opened, including when migration fails.
   */
  createDriver?: () => Promise<Driver>
  /** Overridable only so migration behaviour itself can be tested. */
  migrations?: readonly Migration[]
}

/**
 * Opens the LocalStore and returns it ready to use.
 *
 * @throws MigrationError if the schema cannot be brought up to date, in which
 * case the Driver is closed and the store on disk is left as it was.
 */
export async function openLocalStore(
  options: OpenLocalStoreOptions = {}
): Promise<LocalStore> {
  const createDriver = options.createDriver ?? openDeviceDriver
  const driver = await createDriver()

  try {
    const { to } = await migrate(driver, options.migrations ?? MIGRATIONS)
    return {
      driver,
      repositories: createRepositories(driver),
      schemaVersion: to,
      close: () => driver.close()
    }
  } catch (error) {
    await driver.close().catch(() => undefined)
    throw error
  }
}

/**
 * Imported lazily so that consumers which supply their own Driver — tests, and
 * a future web build with a different engine — never pull `expo-sqlite` in.
 */
async function openDeviceDriver(): Promise<Driver> {
  const { createSQLiteDriver } = await import('@/lib/db/drivers/sqlite')
  return createSQLiteDriver()
}
