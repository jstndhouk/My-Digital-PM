import clsx from 'clsx'
import { useMemo } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { completeTask, update, useShoppingItems, useStores, useTasks } from '@/data/api'
import { groupBySection } from '@/data/shopping'
import type { ShoppingItem } from '@/data/types'
import { IconCheck, IconChevronLeft } from '@/components/icons'
import { notify } from '@/lib/toast'

/**
 * Phone-first shopping: giant rows, tap to check, checked items sink to "In the cart".
 * "Finish" clears the trip: bought one-offs go to the trash, bought staples return to the Library.
 */
export default function StoreMode() {
  const { storeId } = useParams()
  const navigate = useNavigate()
  const store = useStores().find((s) => s.id === storeId)
  const all = useShoppingItems()
  const tasks = useTasks()

  const items = useMemo(
    () => all.filter((i) => i.store_id === storeId && i.active && (i.list === 'buy' || i.list === 'provisions')),
    [all, storeId],
  )
  const toGet = useMemo(() => groupBySection(items.filter((i) => !i.checked), store), [items, store])
  const inCart = useMemo(
    () => items.filter((i) => i.checked).sort((a, b) => (b.checked_at ?? '').localeCompare(a.checked_at ?? '')),
    [items],
  )
  const remaining = items.length - inCart.length

  const toggle = (i: ShoppingItem) =>
    update('shopping_items', i.id, { checked: !i.checked, checked_at: i.checked ? null : new Date().toISOString() })

  function finish() {
    const now = new Date().toISOString()
    const undo: (() => void)[] = []
    for (const i of inCart) {
      if (i.list === 'provisions') {
        update('shopping_items', i.id, { active: false, checked: false, checked_at: null })
        undo.push(() => update('shopping_items', i.id, { active: true, checked: true, checked_at: i.checked_at }))
      } else {
        update('shopping_items', i.id, { deleted_at: now, checked: false })
        undo.push(() => update('shopping_items', i.id, { deleted_at: null, checked: true }))
      }
    }
    // Complete any open shopping-trip task for this store.
    for (const t of tasks) {
      if (t.type === 'shopping_trip' && t.store_id === storeId && t.status !== 'done') {
        undo.push(completeTask(t))
      }
    }
    notify(`Trip done · ${inCart.length} item${inCart.length === 1 ? '' : 's'} bought`, () => undo.forEach((u) => u()))
    navigate(`/shopping/${storeId}`)
  }

  if (!store) return <div className="p-6 text-muted">Store not found.</div>

  return (
    <div className="flex min-h-full flex-col">
      <header className="glass-strong sticky top-0 z-10 !border-x-0 !border-t-0 px-2 pt-[max(8px,env(safe-area-inset-top))] pb-2">
        <div className="flex items-center gap-2">
        <Link to={`/shopping/${store.id}`} className="flex min-h-12 items-center gap-1 px-2 text-muted" aria-label="Back">
          <IconChevronLeft size={22} />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[22px] font-semibold tracking-[-0.02em]">{store.name}</div>
          <div className="text-[13px] text-muted">
            {remaining ? `${remaining} to get` : items.length ? 'Everything’s in the cart' : 'Nothing on the list'}
          </div>
        </div>
        <button
          onClick={finish}
          disabled={!inCart.length}
          className="bg-accent min-h-12 rounded-2xl px-6 font-semibold text-on-accent transition active:scale-95 disabled:opacity-30"
        >
          Finish
        </button>
        </div>
        <div className="mx-2 mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
          <div
            className="bg-accent h-full rounded-full transition-[width] duration-500 ease-out"
            style={{ width: `${items.length ? (inCart.length / items.length) * 100 : 0}%` }}
          />
        </div>
      </header>

      <div className="mx-auto w-full max-w-xl flex-1 px-3 pb-[calc(env(safe-area-inset-bottom)+24px)]">
        {toGet.map(([section, list]) => (
          <section key={section}>
            <h2 className="px-2 pt-6 pb-2 text-[12px] font-semibold tracking-[0.14em] text-muted uppercase">{section}</h2>
            <div className="flex flex-col gap-2">
              {list.map((i) => (
                <Row key={i.id} item={i} onTap={() => toggle(i)} />
              ))}
            </div>
          </section>
        ))}
        {inCart.length > 0 && (
          <section>
            <h2 className="px-2 pt-7 pb-2 text-[12px] font-semibold tracking-[0.14em] text-dim uppercase">In the cart · {inCart.length}</h2>
            <div className="flex flex-col gap-2">
              {inCart.map((i) => (
                <Row key={i.id} item={i} onTap={() => toggle(i)} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  )
}

function Row({ item, onTap }: { item: ShoppingItem; onTap: () => void }) {
  return (
    <button
      onClick={onTap}
      className={clsx(
        'flex min-h-[68px] items-center gap-4 rounded-[20px] border px-4 text-left transition-all duration-200 active:scale-[0.98]',
        item.checked ? 'border-transparent bg-canvas text-dim' : 'border-line bg-surface shadow-press',
      )}
    >
      <span
        className={clsx(
          'flex size-8 shrink-0 items-center justify-center rounded-full',
          item.checked ? 'bg-accent text-on-accent' : 'border-2 border-line-strong',
        )}
      >
        {item.checked && (
          <span style={{ animation: 'cos-pop .35s cubic-bezier(.3,1.4,.5,1)' }}>
            <IconCheck size={18} strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className={clsx('block text-[18px] leading-tight font-medium tracking-[-0.01em] transition-colors', item.checked && 'text-dim line-through')}>
          {item.name}
        </span>
        {(item.quantity || item.notes) && (
          <span className="block text-[13px] text-muted">{[item.quantity && `× ${item.quantity}`, item.notes].filter(Boolean).join(' · ')}</span>
        )}
      </span>
      {item.list === 'provisions' && !item.checked && <span className="text-meta text-dim">staple</span>}
    </button>
  )
}
