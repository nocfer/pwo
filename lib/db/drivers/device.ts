import type { Driver } from '@/lib/db/driver'

/**
 * Imported lazily so that consumers which supply their own Driver — tests —
 * never pull `expo-sqlite` in. Web resolves `device.web.ts` instead.
 */
export async function openDeviceDriver(): Promise<Driver> {
  const { createSQLiteDriver } = await import('@/lib/db/drivers/sqlite')
  return createSQLiteDriver()
}
