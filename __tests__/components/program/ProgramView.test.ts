import { formatExerciseDetail } from '@/components/program/ProgramView'
import { describe, expect, it, vi } from 'vitest'

// ProgramView's import graph reaches the native data layer and the router;
// neither is needed to exercise its formatting helper.
vi.mock('@/hooks/data', () => ({
  useExerciseNames: () => new Map<string, string>()
}))
vi.mock('expo-router', () => ({ router: { navigate: vi.fn() } }))
vi.mock('@/components/common', () => ({
  AnimatedCard: ({ children }: { children: unknown }) => children
}))

describe('formatExerciseDetail', () => {
  // ---- rep blocks: unchanged ----

  it('keeps the multi-set rep wording', () => {
    expect(formatExerciseDetail(3, 10, null)).toBe('3 sets × 10 reps')
  })

  it('drops the set count for a single rep set', () => {
    expect(formatExerciseDetail(1, 10, null)).toBe('10 reps')
  })

  it('falls back to self-guided when there is no target', () => {
    expect(formatExerciseDetail(1, 0, null)).toBe('Self-guided')
  })

  // ---- timed blocks: show the hold, never "0 reps" ----

  it('summarizes a timed block by its duration', () => {
    expect(formatExerciseDetail(3, 0, 60)).toBe('3 sets × 60s')
  })

  it('summarizes a single timed set by its duration', () => {
    expect(formatExerciseDetail(1, 0, 45)).toBe('45s')
  })

  it('ignores a stale rep target when the block is timed', () => {
    expect(formatExerciseDetail(3, 12, 30)).toBe('3 sets × 30s')
  })
})
