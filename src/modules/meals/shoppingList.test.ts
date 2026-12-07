import { describe, expect, it } from 'vitest'
import type { MealSlot, Recipe, ShoppingItem } from '@/data/types'
import { parseIngredient } from '@/lib/ingredients'
import { alreadyListed, buildList, matchItem } from './shoppingList'

const base = { created_at: '', updated_at: '', deleted_at: null, sort_order: 0 }
const recipe = (id: string, name: string, lines: string[]): Recipe => ({
  ...base,
  id,
  name,
  tags: [],
  servings: 4,
  ingredients: lines.map(parseIngredient),
  steps: null,
  prep_minutes: null,
  cook_minutes: null,
  calories: null,
  protein: null,
  carbs: null,
  fat: null,
  prep_ahead: false,
  source_url: null,
  notes: null,
})
const slot = (id: string, recipe_id: string | null, title: string | null = null): MealSlot => ({
  ...base,
  id,
  date: '2026-11-30',
  meal: 'dinner',
  recipe_id,
  title,
  servings: 1,
  calories: null,
  protein: null,
  carbs: null,
  fat: null,
  skipped: false,
})

const R = new Map([
  ['a', recipe('a', 'Chicken', ['2 lb chicken thighs', '1 onion, chopped', '2 cloves garlic', 'salt, to taste'])],
  ['b', recipe('b', 'Chili', ['1 lb ground turkey', '2 onions', '1 cup broth', '3 cloves garlic'])],
  ['c', recipe('c', 'Soup', ['2 cups broth', 'olive oil'])],
])

describe('building a shopping list from the plan', () => {
  const list = buildList([slot('1', 'a'), slot('2', 'b'), slot('3', 'c'), slot('4', null, 'Leftovers')], R)
  const by = (name: string) => list.find((l) => l.name.startsWith(name))!

  it('combines the same ingredient and adds amounts', () => {
    expect(by('onion').quantity).toBe('3')
    expect(by('garlic').quantity).toBe('5 clove')
    expect(by('broth').quantity).toBe('3 cup')
    expect(by('onion').sources).toEqual(['Chicken', 'Chili'])
  })
  it('keeps lines without amounts and marks cupboard staples', () => {
    expect(by('olive oil').quantity).toBe('')
    expect(by('salt').staple).toBe(true)
    expect(by('chicken').staple).toBe(false)
  })
  it('counts a recipe each time it is planned', () => {
    const twice = buildList([slot('1', 'a'), slot('2', 'a')], R)
    expect(twice.find((l) => l.name === 'chicken thighs')!.quantity).toBe('4 lb')
  })
  it('matches what you have bought before', () => {
    const item = (name: string, extra: Partial<ShoppingItem>): ShoppingItem => ({
      ...base,
      id: name,
      name,
      store_id: 's',
      section: 'Produce',
      list: 'buy',
      active: true,
      checked: true,
      checked_at: null,
      quantity: null,
      notes: null,
      ...extra,
    })
    const items = [item('Onions', { updated_at: '2026-11-01' }), item('Garlic', { list: 'provisions', active: true, checked: false })]
    expect(matchItem(by('onion').key, items)?.name).toBe('Onions')
    expect(alreadyListed(matchItem(by('onion').key, items))).toBe(false) // bought (checked) already
    expect(alreadyListed(matchItem(by('garlic').key, items))).toBe(true)
    expect(matchItem(by('broth').key, items)).toBeUndefined()
  })
})
