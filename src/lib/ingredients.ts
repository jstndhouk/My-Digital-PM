/*
  Reading ingredient lines: "1 ½ cups flour, sifted" → { qty: 1.5, unit: 'cup', name: 'flour' }.
  Pure (no imports), shared by the app and the recipe-import server function.
  It's deliberately forgiving: anything it can't read just becomes the name.
*/
export interface ParsedIngredient {
  text: string
  name: string
  qty: number | null
  unit: string | null
}

const FRACTIONS: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125, '⅜': 0.375, '⅝': 0.625, '⅞': 0.875, '⅕': 0.2 }

// Spelling → canonical unit
const UNITS: Record<string, string> = {}
const add = (canon: string, ...forms: string[]) => [canon, ...forms].forEach((f) => (UNITS[f] = canon))
add('cup', 'cups', 'c')
add('tbsp', 'tablespoon', 'tablespoons', 'tbs', 'tbl', 'T')
add('tsp', 'teaspoon', 'teaspoons', 't')
add('lb', 'lbs', 'pound', 'pounds')
add('oz', 'ounce', 'ounces')
add('g', 'gram', 'grams')
add('kg', 'kilogram', 'kilograms')
add('ml', 'milliliter', 'milliliters', 'millilitre', 'millilitres')
add('l', 'liter', 'liters', 'litre', 'litres')
add('qt', 'quart', 'quarts')
add('pt', 'pint', 'pints')
add('clove', 'cloves')
add('can', 'cans')
add('jar', 'jars')
add('package', 'packages', 'pkg', 'pkgs')
add('bunch', 'bunches')
add('head', 'heads')
add('slice', 'slices')
add('stick', 'sticks')
add('sprig', 'sprigs')
add('pinch', 'pinches')
add('dash', 'dashes')
add('handful', 'handfuls')
add('bag', 'bags')
add('box', 'boxes')

function readNumber(s: string): number | null {
  s = s.trim()
  if (FRACTIONS[s] !== undefined) return FRACTIONS[s]
  // "1½" or "1 ½"
  const mixedU = s.match(/^(\d+)\s*([½¼¾⅓⅔⅛⅜⅝⅞⅕])$/)
  if (mixedU) return Number(mixedU[1]) + FRACTIONS[mixedU[2]]
  const mixed = s.match(/^(\d+)\s+(\d+)\/(\d+)$/)
  if (mixed) return Number(mixed[1]) + Number(mixed[2]) / Number(mixed[3])
  const frac = s.match(/^(\d+)\/(\d+)$/)
  if (frac) return Number(frac[1]) / Number(frac[2])
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

// A leading amount: "2", "1.5", "1/2", "1 1/2", "1½", "½", "2-3" / "2 to 3" (keeps the larger).
const NUM = String.raw`(?:\d+\s*[½¼¾⅓⅔⅛⅜⅝⅞⅕]|\d+\s+\d+/\d+|\d+/\d+|\d*\.\d+|\d+|[½¼¾⅓⅔⅛⅜⅝⅞⅕])`
const AMOUNT = new RegExp(String.raw`^(${NUM})(?:\s*(?:-|–|to)\s*(${NUM}))?\s*`)

export function parseIngredient(line: string): ParsedIngredient {
  const text = line.replace(/\s+/g, ' ').trim()
  let rest = text
  let qty: number | null = null
  let unit: string | null = null

  const m = rest.match(AMOUNT)
  if (m) {
    qty = readNumber(m[2] ?? m[1])
    rest = rest.slice(m[0].length)
  }
  // "(14 oz) can" style size notes right after the amount
  rest = rest.replace(/^\([^)]*\)\s*/, '')
  const u = rest.match(/^([A-Za-z]+)\.?(?=\s|$)/)
  if (u && (UNITS[u[1]] || UNITS[u[1].toLowerCase()])) {
    // A single 'T' / 't' only counts as a unit when there was an amount ("1 T butter").
    const raw = u[1]
    if (qty !== null || raw.length > 1) {
      unit = UNITS[raw] ?? UNITS[raw.toLowerCase()]
      rest = rest.slice(u[0].length).trim()
    }
  }
  rest = rest.replace(/^of\s+/i, '')
  return { text, name: cleanName(rest) || text.toLowerCase(), qty, unit }
}

/** The bit worth shopping for: no notes in brackets, nothing after a comma, lower case. */
export function cleanName(s: string): string {
  return s
    .replace(/\([^)]*\)/g, ' ')
    .split(/,| - | – /)[0]
    .replace(/\b(optional|to taste|for serving|divided)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
}

/** Pasted text → ingredient lines (drops bullets, blank lines and "Ingredients" headings). */
export function splitIngredients(text: string): ParsedIngredient[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-•*▢□◦·]|\[\s?\])\s*/, '').trim())
    .filter((l) => l && !/^(ingredients|for the .*):?$/i.test(l))
    .map(parseIngredient)
}

/** A key for combining "onion" and "onions" when building a shopping list. */
export function ingredientKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length > 3 && w.endsWith('ies') ? w.slice(0, -3) + 'y' : w.length > 3 && w.endsWith('oes') ? w.slice(0, -2) : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join(' ')
}
