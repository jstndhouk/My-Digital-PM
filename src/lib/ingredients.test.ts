import { describe, expect, it } from 'vitest'
import { ingredientKey, parseIngredient, splitIngredients } from './ingredients'

const p = (s: string) => {
  const { qty, unit, name } = parseIngredient(s)
  return { qty, unit, name }
}

describe('reading ingredient lines', () => {
  it('reads amount, unit and name', () => {
    expect(p('2 lb chicken thighs')).toEqual({ qty: 2, unit: 'lb', name: 'chicken thighs' })
    expect(p('1 cup rice')).toEqual({ qty: 1, unit: 'cup', name: 'rice' })
    expect(p('3 Tablespoons olive oil')).toEqual({ qty: 3, unit: 'tbsp', name: 'olive oil' })
  })
  it('reads fractions', () => {
    expect(p('1/2 tsp salt').qty).toBe(0.5)
    expect(p('1 1/2 cups flour').qty).toBe(1.5)
    expect(p('1½ cups flour').qty).toBe(1.5)
    expect(p('½ onion')).toEqual({ qty: 0.5, unit: null, name: 'onion' })
  })
  it('drops notes and prep words', () => {
    expect(p('1 onion, finely chopped').name).toBe('onion')
    expect(p('2 cloves garlic (minced)')).toEqual({ qty: 2, unit: 'clove', name: 'garlic' })
    expect(p('1 (14 oz) can diced tomatoes')).toEqual({ qty: 1, unit: 'can', name: 'diced tomatoes' })
    expect(p('salt, to taste')).toEqual({ qty: null, unit: null, name: 'salt' })
  })
  it('handles ranges by keeping the larger amount', () => {
    expect(p('2-3 carrots')).toEqual({ qty: 3, unit: null, name: 'carrots' })
  })
  it("doesn't mistake a word for a unit", () => {
    expect(p('tomatoes').name).toBe('tomatoes')
    expect(p('2 large eggs')).toEqual({ qty: 2, unit: null, name: 'large eggs' })
  })
  it('splits pasted lists', () => {
    const lines = splitIngredients('Ingredients\n- 2 eggs\n• 1 cup milk\n\n▢ 1 tsp vanilla')
    expect(lines.map((l) => l.name)).toEqual(['eggs', 'milk', 'vanilla'])
  })
  it('combines plurals', () => {
    expect(ingredientKey('Onions')).toBe(ingredientKey('onion'))
    expect(ingredientKey('cherry tomatoes')).toBe(ingredientKey('cherry tomato'))
    expect(ingredientKey('berries')).toBe('berry')
    expect(ingredientKey('grass')).toBe('grass')
  })
})
