import { describe, expect, it } from 'vitest'
import type { Recipe } from '@/data/types'
import { parseMenu, plainText, planRefresh, PLN_TAG } from './pln'

const meal = (name: string, plan: string, cal: number, extra: object = {}) => ({
  name,
  description: `<p>${name} description &amp; more</p>`,
  planType: { name: plan },
  categories: [{ name: 'Gluten Free' }],
  microwaveInstructions: '<p><strong>From The Fridge: </strong>Heat 2&nbsp;minutes.</p>\n<p>Stir &amp; enjoy.</p>',
  nutrition: { calories: cal, protein: 33, carbs: 45, fat: 15, sodium: 700 },
  ...extra,
})

const feed = {
  data: {
    store: {
      menus: {
        meals: {
          active: '',
          upcoming: {},
          lifestyle: {
            active: {
              meals: [
                meal('Steak Tacos', 'Lifestyle', 460),
                meal('Snickers Protein Ball', 'Lifestyle', 357, { categories: [{ name: 'Lean Cheats' }] }),
                meal('Jacked Chili', 'Lifestyle', 430),
              ],
            },
          },
          athlete: { active: { meals: [meal('Steak Tacos', 'Athlete', 690)] } },
          empty: { activeID: null, active: null },
        },
      },
    },
  },
}

const recipe = (r: Partial<Recipe>): Recipe =>
  ({ id: r.name, tags: [PLN_TAG], deleted_at: null, calories: 0, protein: 33, carbs: 45, fat: 15, ...r }) as Recipe

describe('Project LeanNation menu', () => {
  const meals = parseMenu(feed)

  it('reads both plans and skips protein balls', () => {
    expect(meals.map((m) => m.name)).toEqual(['Steak Tacos', 'Jacked Chili', 'Steak Tacos (Athlete)'])
    expect(meals[2]).toMatchObject({ plan: 'Athlete', calories: 690, protein: 33, carbs: 45, fat: 15 })
    expect(meals[0].heating).toBe('From The Fridge: Heat 2 minutes.\nStir & enjoy.')
  })

  it('adds new, updates macros, skips trashed and unchanged', () => {
    const all = [
      recipe({ name: 'Steak Tacos', calories: 450 }), // macros changed
      recipe({ name: 'Jacked Chili', calories: 430, deleted_at: '2026-11-29' }), // trashed
      recipe({ name: 'Old Meal', calories: 400 }), // left the menu: untouched
    ]
    const c = planRefresh(meals, all)
    expect(c.add.map((a) => a.name)).toEqual(['Steak Tacos (Athlete)'])
    expect(c.add[0]).toMatchObject({ tags: [PLN_TAG, 'Athlete'], servings: 1, notes: 'Steak Tacos description & more' })
    expect(c.update).toEqual([{ id: 'Steak Tacos', patch: { calories: 460, protein: 33, carbs: 45, fat: 15 } }])
    expect(planRefresh(meals, [...all, recipe({ name: 'Steak Tacos (Athlete)', calories: 690 })]).add).toEqual([])
  })

  it('handles junk', () => {
    expect(parseMenu(null)).toEqual([])
    expect(plainText('')).toBeNull()
  })
})
