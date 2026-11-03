/**
 * usePrefill — each Exercise's last logged rep Set, to fill a new Session's
 * Sets with. Empty when there is no history, so callers use Program targets.
 */

import { useProgress } from '@/hooks/data/useProgress'
import type { ProgressRepository } from '@/lib/repositories/progress'
import type { PrefillMap } from '@/types/workout'
import { useCallback } from 'react'

const NO_PREFILL: PrefillMap = new Map()

export function usePrefill(exerciseIds: string[]) {
  const key = exerciseIds.join(',')
  const { data, loading } = useProgress(
    useCallback(
      (progress: ProgressRepository) =>
        progress.prefill(key ? key.split(',') : []),
      [key]
    )
  )
  return { prefillMap: data ?? NO_PREFILL, isLoading: loading }
}
