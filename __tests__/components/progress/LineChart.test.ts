import { yAxisTicks } from '@/components/progress/LineChart'
import { describe, expect, it } from 'vitest'

describe('yAxisTicks', () => {
  // ---- varied series: unchanged ----

  it('returns the real max, midpoint and min for a varied series', () => {
    expect(yAxisTicks(10, 30)).toEqual([30, 20, 10])
  })

  it('keeps the fractional midpoint of a varied series', () => {
    expect(yAxisTicks(10, 25)).toEqual([25, 17.5, 10])
  })

  // ---- flat series: distinct labels ----

  it('pads a flat series so its three labels differ', () => {
    const ticks = yAxisTicks(24, 24)
    expect(ticks).toEqual([26, 24, 22])
    expect(new Set(ticks).size).toBe(3)
  })

  it('keeps the series value in the middle of the padded axis', () => {
    for (const value of [1, 7, 24, 100, 135]) {
      const [, middle] = yAxisTicks(value, value)
      expect(middle).toBe(value)
    }
  })

  it('never gives a flat non-negative series a negative bottom label', () => {
    for (const value of [0, 1, 7, 24, 100]) {
      const [, , bottom] = yAxisTicks(value, value)
      expect(bottom).toBeGreaterThanOrEqual(0)
    }
  })

  it('labels an all-zero series 2 / 1 / 0 rather than 0 / 0 / 0', () => {
    expect(yAxisTicks(0, 0)).toEqual([2, 1, 0])
  })

  it('treats a single point as a flat series', () => {
    expect(yAxisTicks(42, 42)).toEqual([46, 42, 38])
  })
})
