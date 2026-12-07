/*
  Turning a week of meals into shopping lines. Pure, so it's tested on its own.
  - Every planned recipe counts once per time it's on the plan.
  - Lines with the same ingredient (plural or not) are combined; amounts in the same
    unit are added ("2 lb + 1 lb" → "3 lb"), different units are listed side by side.
*/
import type { MealSlot, Recipe, ShoppingItem } from '@/data/types'
import { ingredientKey } from '@/lib/ingredients'

export interface ListLine {
  key: string
  name: string
  quantity: string // "3 lb", "2 · 1 cup", or ""
  sources: string[] // recipe names, for "For: …"
  staple: boolean // usually in the cupboard: starts unticked
}

const STAPLES = new Set(['water', 'salt', 'kosher salt', 'sea salt', 'pepper', 'black pepper', 'salt and pepper', 'ice', 'cooking spray'].map(ingredientKey))

const fmt = (n: number) => String(+n.toFixed(2))

export function buildList(slots: MealSlot[], recipes: Map<string, Recipe>): ListLine[] {
  const lines = new Map<string, { name: string; amounts: Map<string, number>; loose: boolean; sources: Set<string> }>()
  for (const s of slots) {
    const r = s.recipe_id ? recipes.get(s.recipe_id) : undefined
    if (!r) continue
    for (const ing of r.ingredients) {
      const key = ingredientKey(ing.name)
      if (!key) continue
      let line = lines.get(key)
      if (!line) {
        line = { name: ing.name, amounts: new Map(), loose: false, sources: new Set() }
        lines.set(key, line)
      }
      line.sources.add(r.name)
      if (ing.qty == null) line.loose = true
      else {
        const unit = ing.unit ?? ''
        line.amounts.set(unit, (line.amounts.get(unit) ?? 0) + ing.qty)
      }
    }
  }
  return [...lines.entries()]
    .map(([key, l]) => ({
      key,
      name: l.name,
      quantity: [...l.amounts.entries()].map(([u, n]) => (u ? `${fmt(n)} ${u}` : fmt(n))).join(' · '),
      sources: [...l.sources],
      staple: STAPLES.has(key),
    }))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** What's already known about a line: the matching shopping item, if any (most recently used). */
export function matchItem(key: string, items: ShoppingItem[]): ShoppingItem | undefined {
  return items
    .filter((i) => !i.deleted_at && ingredientKey(i.name) === key)
    .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0]
}

/** Is this item already waiting on a list (so adding it again would be a duplicate)? */
export function alreadyListed(i: ShoppingItem | undefined): boolean {
  if (!i) return false
  return (i.list === 'buy' && i.active && !i.checked) || (i.list === 'provisions' && i.active && !i.checked)
}
