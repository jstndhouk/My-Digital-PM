import { describe, expect, it } from 'vitest'
import type { MealSlot, Recipe } from '@/data/types'
import { dayMacros } from './plan'

const slot = (extra: Partial<MealSlot>): MealSlot =>
  ({ id: 's', date: '2026-11-30', meal: 'dinner', recipe_id: null, title: null, servings: 1, calories: null, protein: null, carbs: null, fat: null, skipped: false, ...extra }) as MealSlot
const recipes = new Map([['r1', { id: 'r1', calories: 450, protein: 33, carbs: 45, fat: 15 } as Recipe]])

describe('day macros', () => {
  it('adds recipes (per serving) and typed-in meals (as entered)', () => {
    const m = dayMacros(
      [slot({ recipe_id: 'r1', servings: 2 }), slot({ title: 'Chipotle bowl', calories: 900, protein: 50 }), slot({ title: 'Leftovers' })],
      recipes,
    )
    expect(m).toEqual({ calories: 1800, protein: 116, carbs: 90, fat: 30, known: true, partial: true }) // the Chipotle bowl has no carbs/fat
    expect(dayMacros([slot({ recipe_id: 'r1' })], recipes).partial).toBe(false)
    // A skipped meal counts as zero and doesn't make the day rough.
    expect(dayMacros([slot({ recipe_id: 'r1' }), slot({ title: 'Lunch out', skipped: true })], recipes)).toMatchObject({ calories: 450, partial: false })
  })

  it('ignores a deleted recipe and unknown notes', () => {
    expect(dayMacros([slot({ recipe_id: 'gone' }), slot({ title: 'Eating out' })], recipes).known).toBe(false)
  })
})

describe('macro targets', () => {
  const t = { protein: 190, carbs: 160, fat: 65 }
  it('works out calories and gaps', async () => {
    const { targetCalories, macroGaps, signed } = await import('./plan')
    expect(targetCalories(t)).toBe(1985)
    const g = macroGaps({ calories: 2300, protein: 160, carbs: 165, fat: 80, known: true, partial: false }, t)
    expect(g.map((x) => [x.key, x.diff, x.flag])).toEqual([
      ['calories', 315, true], // over by 16%
      ['protein', -30, true], // short by 16%
      ['carbs', 5, false], // within 10%
      ['fat', 15, true], // over by 23%
    ])
    expect(macroGaps({ calories: 1900, protein: 200, carbs: 120, fat: 50, known: true, partial: false }, t).some((x) => x.flag)).toBe(false) // more protein / fewer carbs is fine
    expect([signed(12), signed(-13), signed(0)]).toEqual(['+12', '−13', '±0'])
  })

  it('averages only planned days', async () => {
    const { weekAverage } = await import('./plan')
    const a = weekAverage([
      { calories: 2000, protein: 180, carbs: 150, fat: 60, known: true, partial: false },
      { calories: 0, protein: 0, carbs: 0, fat: 0, known: false, partial: true },
      { calories: 1800, protein: 200, carbs: 170, fat: 70, known: true, partial: true },
    ])
    expect(a).toMatchObject({ calories: 1900, protein: 190, carbs: 160, fat: 65, days: 2, partial: true })
    expect(weekAverage([])).toBeNull()
  })
})
