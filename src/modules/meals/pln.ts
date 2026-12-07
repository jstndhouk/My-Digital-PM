/*
  Project LeanNation (one store location — change STORE below to yours) menu → recipes. Their public store feed lists every
  meal on the current menu with macros, for each plan (Lifestyle, Athlete). The feed allows
  browsers to read it, so the app fetches it directly; no server piece.

  Refresh rules (original owner's pick): add new meals, update macros on ones we have, never revive a
  meal you trashed, and keep meals that left the menu (so past plans stay intact).
  Protein balls ("Lean Cheats") are left out.
*/
import type { Recipe } from '@/data/types'

export const PLN_TAG = 'Project LeanNation'
const STORE = 'https://apiv2.projectleannation.com/public/stores/62e4177d91b803110b1a118a' // one store location; change to your own store's id

export interface PlnMeal {
  name: string // recipe name: "Steak Tacos", or "Steak Tacos (Athlete)" for non-Lifestyle plans
  plan: string
  description: string | null
  heating: string | null
  calories: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
}

interface FeedMeal {
  name?: string
  description?: string
  microwaveInstructions?: string
  categories?: { name?: string }[]
  planType?: { name?: string }
  nutrition?: { calories?: number; protein?: number; carbs?: number; fat?: number }
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : null)

/** The feed's HTML heating notes as plain text, one paragraph per line. */
export function plainText(html: string | undefined): string | null {
  if (!html) return null
  const text = html
    .replace(/<\/p>|<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&rsquo;/g, '’')
    .split('\n')
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
  return text || null
}

export function parseMenu(json: unknown): PlnMeal[] {
  const menus = (json as { data?: { store?: { menus?: { meals?: Record<string, unknown> } } } })?.data?.store?.menus?.meals ?? {}
  const out: PlnMeal[] = []
  const seen = new Set<string>()
  for (const entry of Object.values(menus)) {
    const meals = (entry as { active?: { meals?: FeedMeal[] } } | null)?.active?.meals
    if (!Array.isArray(meals)) continue
    for (const m of meals) {
      const base = m.name?.trim()
      if (!base) continue
      if (m.categories?.some((c) => c.name === 'Lean Cheats') || /protein ball/i.test(base)) continue
      const plan = m.planType?.name?.trim() || 'Lifestyle'
      const name = plan === 'Lifestyle' ? base : `${base} (${plan})`
      if (seen.has(name.toLowerCase())) continue
      seen.add(name.toLowerCase())
      out.push({
        name,
        plan,
        description: plainText(m.description),
        heating: plainText(m.microwaveInstructions),
        calories: num(m.nutrition?.calories),
        protein: num(m.nutrition?.protein),
        carbs: num(m.nutrition?.carbs),
        fat: num(m.nutrition?.fat),
      })
    }
  }
  return out
}

export interface PlnChanges {
  add: Partial<Recipe>[]
  update: { id: string; patch: Partial<Recipe> }[]
  unchanged: number
}

/** What a refresh would do, given every recipe row (trashed ones included). */
export function planRefresh(meals: PlnMeal[], all: Recipe[]): PlnChanges {
  const mine = new Map(all.filter((r) => r.tags.includes(PLN_TAG)).map((r) => [r.name.toLowerCase(), r]))
  const changes: PlnChanges = { add: [], update: [], unchanged: 0 }
  for (const m of meals) {
    const have = mine.get(m.name.toLowerCase())
    const macros = { calories: m.calories, protein: m.protein, carbs: m.carbs, fat: m.fat }
    if (!have) {
      changes.add.push({
        name: m.name,
        tags: [PLN_TAG, m.plan],
        servings: 1,
        notes: m.description,
        steps: m.heating,
        ...macros,
      })
    } else if (have.deleted_at) {
      continue // you trashed it: leave it out
    } else if ((Object.keys(macros) as (keyof typeof macros)[]).some((k) => have[k] !== macros[k])) {
      changes.update.push({ id: have.id, patch: macros })
    } else {
      changes.unchanged++
    }
  }
  return changes
}

export async function fetchMenu(): Promise<PlnMeal[]> {
  let res: Response
  try {
    res = await fetch(STORE)
  } catch {
    throw new Error('Couldn’t reach Project LeanNation. Check your connection.')
  }
  if (!res.ok) throw new Error('Project LeanNation’s menu isn’t available right now.')
  const meals = parseMenu(await res.json())
  if (!meals.length) throw new Error('Project LeanNation’s menu came back empty. Try again later.')
  return meals
}
