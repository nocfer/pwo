/**
 * The app-facing data contract.
 *
 * Features reach data only through these Repositories — never through a Driver
 * and never through SQL. That is what lets the storage engine change (ADR-0004)
 * and what lets any feature be tested against an in-memory LocalStore.
 *
 * Repositories for the domain aggregates (Exercise, Program, Log) arrive with
 * the tickets that migrate them; `meta` is the LocalStore's own bookkeeping.
 */

import type { Driver } from '@/lib/db/driver'
import {
  createMetaRepository,
  type MetaRepository
} from '@/lib/repositories/meta'

export type Repositories = {
  meta: MetaRepository
}

export function createRepositories(driver: Driver): Repositories {
  return {
    meta: createMetaRepository(driver)
  }
}

export type { MetaRepository }
