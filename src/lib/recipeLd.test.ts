import { describe, expect, it } from 'vitest'
import { extractRecipe, minutes } from './recipeLd'

const page = (ld: unknown) => `<html><head><script type="application/ld+json">${JSON.stringify(ld)}</script></head><body>…</body></html>`

describe('importing a recipe from a web page', () => {
  it('reads a Yoast-style @graph page', () => {
    const r = extractRecipe(
      page({
        '@context': 'https://schema.org',
        '@graph': [
          { '@type': 'WebPage', name: 'Blog' },
          {
            '@type': 'Recipe',
            name: 'Sheet-Pan Chicken &amp; Veggies',
            recipeYield: ['4', '4 servings'],
            prepTime: 'PT15M',
            cookTime: 'PT35M',
            recipeIngredient: ['2 lb chicken thighs', '1 &frac12; cups broccoli florets', '2 tbsp olive oil'],
            recipeInstructions: [
              { '@type': 'HowToStep', text: 'Heat the oven to 425°F.' },
              { '@type': 'HowToStep', text: 'Toss and roast 35 minutes.' },
            ],
            nutrition: { calories: '420 kcal', proteinContent: '38 g', carbohydrateContent: '12 g', fatContent: '24 g' },
            recipeCategory: 'Dinner',
            recipeCuisine: ['American'],
          },
        ],
      }),
    )!
    expect(r.name).toBe('Sheet-Pan Chicken & Veggies')
    expect(r.servings).toBe(4)
    expect(r.prep_minutes).toBe(15)
    expect(r.cook_minutes).toBe(35)
    expect(r.ingredients.map((i) => [i.qty, i.unit, i.name])).toEqual([
      [2, 'lb', 'chicken thighs'],
      [1.5, 'cup', 'broccoli florets'],
      [2, 'tbsp', 'olive oil'],
    ])
    expect(r.steps).toBe('1. Heat the oven to 425°F.\n2. Toss and roast 35 minutes.')
    expect([r.calories, r.protein, r.carbs, r.fat]).toEqual([420, 38, 12, 24])
    expect(r.tags).toEqual(['dinner', 'american'])
  })

  it('reads sectioned instructions and a plain array', () => {
    const r = extractRecipe(
      page([
        {
          '@type': ['Recipe', 'NewsArticle'],
          name: 'Pancakes',
          recipeIngredient: ['1 cup flour'],
          recipeInstructions: [{ '@type': 'HowToSection', name: 'Batter', itemListElement: [{ text: 'Whisk.' }] }],
          totalTime: 'PT20M',
        },
      ]),
    )!
    expect(r.name).toBe('Pancakes')
    expect(r.steps).toBe('Batter:\n2. Whisk.')
    expect(r.cook_minutes).toBe(20)
  })

  it('returns nothing when there is no recipe data', () => {
    expect(extractRecipe('<html><script type="application/ld+json">{"@type":"WebPage"}</script></html>')).toBeNull()
    expect(extractRecipe('<html>no data</html>')).toBeNull()
  })

  it('reads durations', () => {
    expect(minutes('PT1H15M')).toBe(75)
    expect(minutes('PT45M')).toBe(45)
    expect(minutes(undefined)).toBeNull()
  })
})
