/*
  Pulls a recipe out of a web page. Most recipe sites embed a machine-readable copy
  (schema.org "Recipe" in a <script type="application/ld+json"> block) for Google;
  we read that, so no AI or scraping rules are needed. Pure: shared by the server
  function and tests.
*/
import { parseIngredient, type ParsedIngredient } from './ingredients'

export interface ImportedRecipe {
  name: string
  servings: number | null
  ingredients: ParsedIngredient[]
  steps: string | null
  prep_minutes: number | null
  cook_minutes: number | null
  calories: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  tags: string[]
}

type Json = Record<string, unknown>

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', ndash: '–', mdash: '—', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', hellip: '…' }

export function decode(s: string): string {
  return s
    .replace(/<[^>]+>/g, ' ')
    .replace(/&(#x?[0-9a-f]+|[a-z][a-z0-9]*);/gi, (m, e: string) => {
      if (e[0] === '#') {
        const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)
        return Number.isFinite(code) ? String.fromCodePoint(code) : m
      }
      return ENTITIES[e.toLowerCase()] ?? m
    })
    .replace(/\s+/g, ' ')
    .trim()
}

/** "PT1H15M" → 75 */
export function minutes(iso: unknown): number | null {
  if (typeof iso !== 'string') return null
  const m = iso.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/i)
  if (!m) return null
  const total = Number(m[1] ?? 0) * 1440 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0)
  return total || null
}

/** "350 kcal" / "20 g" / 20 → 350 / 20 */
function num(v: unknown): number | null {
  if (typeof v === 'number') return Math.round(v)
  if (typeof v !== 'string') return null
  const m = v.replace(',', '').match(/\d+(\.\d+)?/)
  return m ? Math.round(Number(m[0])) : null
}

function isRecipe(o: unknown): o is Json {
  if (!o || typeof o !== 'object') return false
  const t = (o as Json)['@type']
  return t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))
}

function findRecipe(node: unknown): Json | null {
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n)
      if (r) return r
    }
    return null
  }
  if (!node || typeof node !== 'object') return null
  if (isRecipe(node)) return node
  const o = node as Json
  if (o['@graph']) return findRecipe(o['@graph'])
  if (o.mainEntity) return findRecipe(o.mainEntity)
  return null
}

function stepsText(v: unknown): string[] {
  if (typeof v === 'string') return v.split(/\n+/).map(decode).filter(Boolean)
  if (Array.isArray(v)) return v.flatMap(stepsText)
  if (v && typeof v === 'object') {
    const o = v as Json
    if (o.itemListElement) {
      const inner = stepsText(o.itemListElement)
      return typeof o.name === 'string' && inner.length ? [`${decode(o.name)}:`, ...inner] : inner
    }
    if (typeof o.text === 'string') return [decode(o.text)]
    if (typeof o.name === 'string') return [decode(o.name)]
  }
  return []
}

function list(v: unknown): string[] {
  if (Array.isArray(v)) return v.flatMap(list)
  if (typeof v === 'string') return v.split(',').map((s) => decode(s)).filter(Boolean)
  return []
}

export function extractRecipe(html: string): ImportedRecipe | null {
  const blocks = html.matchAll(/<script[^>]*type=["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)
  for (const [, body] of blocks) {
    let data: unknown
    try {
      data = JSON.parse(body.trim())
    } catch {
      continue
    }
    const r = findRecipe(data)
    if (!r) continue
    const nutrition = (r.nutrition ?? {}) as Json
    const yieldRaw = Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield
    const steps = stepsText(r.recipeInstructions)
    const ingredients = (Array.isArray(r.recipeIngredient) ? r.recipeIngredient : [])
      .filter((x): x is string => typeof x === 'string')
      .map((x) => parseIngredient(decode(x)))
      .filter((x) => x.text)
    const tags = [...new Set([...list(r.recipeCategory), ...list(r.recipeCuisine)].map((t) => t.toLowerCase()))].slice(0, 5)
    return {
      name: decode(String(r.name ?? 'Untitled recipe')),
      servings: num(yieldRaw),
      ingredients,
      steps: steps.length ? steps.map((s, i) => (s.endsWith(':') ? s : `${i + 1}. ${s}`)).join('\n') : null,
      prep_minutes: minutes(r.prepTime),
      cook_minutes: minutes(r.cookTime) ?? (minutes(r.totalTime) && minutes(r.prepTime) ? minutes(r.totalTime)! - minutes(r.prepTime)! : minutes(r.totalTime)),
      calories: num(nutrition.calories),
      protein: num(nutrition.proteinContent),
      carbs: num(nutrition.carbohydrateContent),
      fat: num(nutrition.fatContent),
      tags,
    }
  }
  return null
}
