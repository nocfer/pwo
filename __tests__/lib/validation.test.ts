import { describe, expect, it } from 'vitest'
import { validateExercise, validateProgram } from '@/lib/validation'

const fields = (r: { errors: { field: string }[] }) =>
  r.errors.map(e => e.field)

describe('validateExercise', () => {
  it('accepts a minimal valid exercise', () => {
    expect(
      validateExercise({ name: 'Push Up', category: 'strength' }).isValid
    ).toBe(true)
  })

  it('reports each bad field in order', () => {
    const r = validateExercise({
      name: '',
      category: '  ' as never,
      icon: 'nope',
      description: 'x'.repeat(501),
      tags: ['ok', ' '],
      usageCount: -1
    })
    expect(fields(r)).toEqual([
      'name',
      'category',
      'icon',
      'description',
      'tags',
      'usageCount'
    ])
  })
})

describe('validateProgram', () => {
  it('skips block checks for challenges', () => {
    expect(
      validateProgram({ name: 'C', challengeConfig: {} as never }).isValid
    ).toBe(true)
  })

  it('validates blocks', () => {
    const r = validateProgram({
      name: 'P',
      blocks: [
        { type: 'rest', seconds: 0 },
        {
          type: 'exercise',
          exerciseId: 'e1',
          targetReps: [5, 0],
          sets: 1.5,
          restBetweenSets: -1
        }
      ] as never
    })
    expect(fields(r)).toEqual([
      'blocks[0].seconds',
      'blocks[1].targetReps',
      'blocks[1].sets',
      'blocks[1].restBetweenSets'
    ])
  })
})
