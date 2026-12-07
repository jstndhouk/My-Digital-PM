/*
  "Shopping list" for a week of meals: shows every ingredient (combined), you untick
  what you already have, and the rest goes to the Buy list. Things you've bought before
  keep their store and aisle; new things go to the store you pick. One Undo reverts it all.
*/
import clsx from 'clsx'
import { format } from 'date-fns'
import { useMemo, useState } from 'react'
import { create, destroy, update, useMealSlots, useRecipes, useShoppingItems, useStores } from '@/data/api'
import type { ISODate, ShoppingItem } from '@/data/types'
import { Panel } from '@/components/Panel'
import { Button, Select } from '@/components/ui'
import { IconX } from '@/components/icons'
import { parseDate } from '@/lib/dates'
import { notify } from '@/lib/toast'
import { alreadyListed, buildList, matchItem } from './shoppingList'

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

function lastStore(): string | null {
  try {
    return JSON.parse(localStorage.getItem('cos-last-store') ?? 'null')
  } catch {
    return null
  }
}

export function GenerateList({ days, onClose }: { days: ISODate[]; onClose: () => void }) {
  const slots = useMealSlots()
  const recipes = useRecipes()
  const items = useShoppingItems()
  const stores = useStores()
  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes])
  const week = useMemo(() => new Set(days), [days])

  const lines = useMemo(() => {
    const list = buildList(
      slots.filter((s) => week.has(s.date)),
      byId,
    )
    return list.map((l) => {
      const match = matchItem(l.key, items)
      return { ...l, match, listed: alreadyListed(match) }
    })
    // Built once when opened, so ticking doesn't reshuffle as items change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const [picked, setPicked] = useState(() => new Set(lines.filter((l) => !l.staple && !l.listed).map((l) => l.key)))
  const [defaultStore, setDefaultStore] = useState(() => stores.find((s) => s.id === lastStore())?.id ?? stores[0]?.id ?? '')
  const storeName = (id: string | null) => stores.find((s) => s.id === id)?.name ?? 'No store'
  const count = lines.filter((l) => picked.has(l.key) && !l.listed).length
  const range = `${format(parseDate(days[0]), 'MMM d')} – ${format(parseDate(days[days.length - 1]), 'MMM d')}`

  function apply() {
    const undo: (() => void)[] = []
    for (const l of lines) {
      if (!picked.has(l.key) || l.listed) continue
      const notes = `For: ${l.sources.join(', ')}`
      const m = l.match
      if (m) {
        const patch: Partial<ShoppingItem> =
          m.list === 'provisions'
            ? { active: true, checked: false, checked_at: null, quantity: l.quantity || m.quantity }
            : { list: 'buy', active: true, checked: false, checked_at: null, quantity: l.quantity || null, notes }
        const before = Object.fromEntries(Object.keys(patch).map((k) => [k, m[k as keyof ShoppingItem]])) as Partial<ShoppingItem>
        update('shopping_items', m.id, patch)
        undo.push(() => update('shopping_items', m.id, before))
      } else {
        const row = create('shopping_items', {
          name: cap(l.name),
          store_id: defaultStore || null,
          section: null,
          list: 'buy',
          active: true,
          quantity: l.quantity || null,
          notes,
        })
        undo.push(() => destroy('shopping_items', row.id))
      }
    }
    notify(`Added ${undo.length} item${undo.length === 1 ? '' : 's'} to the Buy list`, () => undo.forEach((u) => u()))
    onClose()
  }

  const toggle = (k: string) =>
    setPicked((p) => {
      const n = new Set(p)
      if (n.has(k)) n.delete(k)
      else n.add(k)
      return n
    })

  return (
    <Panel onClose={onClose} label="Shopping list">
      <div className="flex h-full flex-col">
        <div className="flex items-center gap-2 px-4 pt-3 pb-2">
          <div className="min-w-0 flex-1">
            <div className="font-semibold">Shopping list</div>
            <div className="text-meta text-muted">Meals for {range}. Untick what you already have.</div>
          </div>
          <button onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4">
          {lines.length === 0 ? (
            <p className="py-6 text-muted">No recipes with ingredients on the plan for this week yet.</p>
          ) : (
            <>
              {lines.some((l) => !l.match) && stores.length > 0 && (
                <label className="mb-3 flex items-center gap-2 text-meta text-muted">
                  New items go to
                  <Select value={defaultStore} onChange={(e) => setDefaultStore(e.target.value)} className="w-auto">
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </Select>
                </label>
              )}
              <ul className="divide-y divide-line rounded-xl border border-line md:rounded-lg">
                {lines.map((l) => (
                  <li key={l.key}>
                    <label className={clsx('flex cursor-pointer items-start gap-3 px-3 py-2.5 md:py-2', l.listed && 'opacity-55')}>
                      <input
                        type="checkbox"
                        disabled={l.listed}
                        checked={l.listed || picked.has(l.key)}
                        onChange={() => toggle(l.key)}
                        className="mt-0.5 size-5 shrink-0 accent-[var(--color-accent)] md:size-4"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block">
                          {cap(l.name)}
                          {l.quantity && <span className="ml-1.5 text-muted tabular-nums">{l.quantity}</span>}
                        </span>
                        <span className="block truncate text-meta text-dim">
                          {l.listed
                            ? 'Already on the list'
                            : l.match
                              ? `${storeName(l.match.store_id)}${l.match.section ? ` · ${l.match.section}` : ''}`
                              : `New · ${storeName(defaultStore || null)}`}
                          {' · '}
                          {l.sources.join(', ')}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>

        <div className="flex gap-2 border-t border-line px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" className="ml-auto px-5" disabled={!count} onClick={apply}>
            Add {count} to Buy list
          </Button>
        </div>
      </div>
    </Panel>
  )
}
