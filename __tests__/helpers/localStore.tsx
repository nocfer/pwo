/**
 * Test helper: an in-memory-backed LocalStore, and a wrapper that puts its
 * Repositories in context for any component under test.
 *
 * This is the payoff of the driver seam — a real SQLite schema, real migrations,
 * no device and no browser.
 */

import { RepositoryProvider } from '@/context/RepositoryContext'
import { createMemoryDriver } from '@/lib/db/drivers/memory'
import { openLocalStore, type LocalStore } from '@/lib/db/localStore'
import type { Repositories } from '@/lib/repositories'
import React, { type ReactElement, type ReactNode } from 'react'

export type TestLocalStore = {
  store: LocalStore
  repositories: Repositories
  /** Wraps `children` in a RepositoryProvider backed by this store. */
  wrap(children: ReactNode): ReactElement
  close(): Promise<void>
}

export async function createTestLocalStore(): Promise<TestLocalStore> {
  const store = await openLocalStore({
    createDriver: async () => createMemoryDriver()
  })

  return {
    store,
    repositories: store.repositories,
    wrap: children =>
      React.createElement(RepositoryProvider, { store }, children),
    close: () => store.close()
  }
}
