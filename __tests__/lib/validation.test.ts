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
  it('accepts a minimal valid program', () => {
    expect(
      validateProgram({
        name: 'P',
        blocks: [{ type: 'exercise', exerciseId: 'e1' }]
      }).isValid
    ).toBe(true)
  })

  it('accepts a default rest of 0', () => {
    expect(
      validateProgram({
        name: 'P',
        defaultRestBetweenExercises: 0,
        blocks: [{ type: 'exercise', exerciseId: 'e1' }]
      }).isValid
    ).toBe(true)
  })

  it('rejects something that is not a program', () => {
    expect(validateProgram(null).isValid).toBe(false)
  })

  it('validates blocks', () => {
    const r = validateProgram({
      name: 'P',
      initialWarmup: { seconds: 0 },
      blocks: [
        { type: 'rest', seconds: 30 },
        {
          type: 'exercise',
          exerciseId: 'e1',
          targetReps: [5, 0],
          sets: 1.5,
          restBetweenSets: -1
        }
      ]
    })
    expect(fields(r)).toEqual([
      'initialWarmup.seconds',
      'blocks[0].type',
      'blocks[0].exerciseId',
      'blocks[1].targetReps',
      'blocks[1].sets',
      'blocks[1].restBetweenSets'
    ])
  })
})
