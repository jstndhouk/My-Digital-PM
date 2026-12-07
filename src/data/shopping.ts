import type { ShoppingItem, Store } from './types'

/** Group items by store section in aisle order; items without a known section go last under "Other". */
export function groupBySection(items: ShoppingItem[], store: Store | undefined): [string, ShoppingItem[]][] {
  const order = store?.sections ?? []
  const groups = new Map<string, ShoppingItem[]>()
  for (const s of order) groups.set(s, [])
  const other: ShoppingItem[] = []
  for (const i of items) {
    if (i.section && groups.has(i.section)) groups.get(i.section)!.push(i)
    else other.push(i)
  }
  const out = [...groups.entries()].filter(([, l]) => l.length)
  if (other.length) out.push([order.length ? 'Other' : 'Items', other])
  for (const [, l] of out) l.sort((a, b) => a.name.localeCompare(b.name))
  return out
}
