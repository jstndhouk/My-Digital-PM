import clsx from 'clsx'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { create, trash, update, useShoppingItems, useStores } from '@/data/api'
import { groupBySection } from '@/data/shopping'
import type { ShoppingItem, ShoppingList, Store } from '@/data/types'
import { IconCart, IconPlus, IconSettings, IconX } from '@/components/icons'
import { Panel } from '@/components/Panel'
import { StoreEditor } from '@/components/StoreEditor'
import { Button, Empty, Field, IconButton, Page, PageHeader, Select, TextInput } from '@/components/ui'
import { useDraftField, useLocalPref } from '@/lib/hooks'
import { InlineAdd } from './Inbox'

type Tab = ShoppingList | 'library'

const TABS: { value: Tab; label: string; hint: string }[] = [
  { value: 'buy', label: 'Buy list', hint: 'One-off items for the next trip.' },
  { value: 'provisions', label: 'Provisions', hint: 'Staples you need now. Once bought they go back to the Library.' },
  { value: 'considering', label: 'Considering', hint: 'Maybe-buys. Not shown in Store mode.' },
  { value: 'library', label: 'Library', hint: 'Staples you don’t need right now. Tap + when you’re running low.' },
]

const inTab = (i: ShoppingItem, tab: Tab) =>
  tab === 'library' ? i.list === 'provisions' && !i.active : i.list === tab && i.active

export default function Shopping() {
  const stores = useStores()
  const { storeId } = useParams()
  const navigate = useNavigate()
  const [lastStore, setLastStore] = useLocalPref<string | null>('cos-last-store', null)
  const store = stores.find((s) => s.id === storeId) ?? stores.find((s) => s.id === lastStore) ?? stores[0]

  useEffect(() => {
    if (store && store.id !== lastStore) setLastStore(store.id)
  }, [store, lastStore, setLastStore])

  if (!stores.length) {
    return (
      <Page>
        <PageHeader title="Shopping" />
        <Empty>Add your first store to start a list.</Empty>
        <div className="mt-3">
          <InlineAdd placeholder="Store name (e.g. Kroger)" onAdd={(name) => navigate(`/shopping/${create('stores', { name }).id}`)} />
        </div>
      </Page>
    )
  }
  return <StoreView key={store!.id} store={store!} stores={stores} />
}

function StoreView({ store, stores }: { store: Store; stores: Store[] }) {
  const navigate = useNavigate()
  const all = useShoppingItems()
  const [tab, setTab] = useLocalPref<Tab>('cos-shop-tab', 'buy')
  const [editingStore, setEditingStore] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [addingStore, setAddingStore] = useState(false)

  const items = useMemo(() => all.filter((i) => i.store_id === store.id), [all, store.id])
  const counts = useMemo(() => {
    const c: Record<Tab, number> = { buy: 0, provisions: 0, considering: 0, library: 0 }
    for (const i of items) for (const t of TABS) if (inTab(i, t.value)) c[t.value]++
    return c
  }, [items])
  const groups = useMemo(() => groupBySection(items.filter((i) => inTab(i, tab)), store), [items, tab, store])
  const editItem = items.find((i) => i.id === editing)

  return (
    <Page>
      <PageHeader
        title="Shopping"
        right={
          <>
            <IconButton label="Edit store & sections" onClick={() => setEditingStore(true)}>
              <IconSettings size={17} />
            </IconButton>
            <Link
              to={`/shopping/${store.id}/go`}
              className="bg-accent inline-flex min-h-11 items-center gap-1.5 rounded-xl px-4 text-[13px] font-semibold text-on-accent transition active:scale-95 md:min-h-8 md:rounded-md"
            >
              <IconCart size={16} /> Store mode
            </Link>
          </>
        }
      />

      {/* Store switcher */}
      <div className="-mx-4 mb-3 flex gap-1.5 overflow-x-auto px-4 pb-1 md:mx-0 md:px-0">
        {stores.map((s) => (
          <Link
            key={s.id}
            to={`/shopping/${s.id}`}
            replace
            className={clsx(
              'flex min-h-10 shrink-0 items-center rounded-full border px-4 text-[14px] font-medium transition-all md:min-h-8 md:text-[13px]',
              s.id === store.id
                ? 'border-accent/60 bg-accent/15 text-accent'
                : 'border-line-strong bg-surface-2 text-muted',
            )}
          >
            {s.name}
          </Link>
        ))}
        {addingStore ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const name = new FormData(e.currentTarget).get('name')?.toString().trim()
              setAddingStore(false)
              if (name) navigate(`/shopping/${create('stores', { name, sort_order: (stores.at(-1)?.sort_order ?? 0) + 1 }).id}`)
            }}
          >
            <input
              name="name"
              autoFocus
              onBlur={() => setAddingStore(false)}
              placeholder="Store name"
              className="min-h-10 w-36 rounded-full border border-accent bg-transparent px-4 outline-none md:min-h-8"
            />
          </form>
        ) : (
          <button
            onClick={() => setAddingStore(true)}
            aria-label="Add store"
            className="flex min-h-10 shrink-0 items-center rounded-full border border-dashed border-line px-3 text-muted md:min-h-8"
          >
            <IconPlus size={15} />
          </button>
        )}
      </div>

      {/* List tabs */}
      <div className="grid grid-cols-4 gap-1 rounded-2xl border border-line bg-surface-2 p-1 md:rounded-lg">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => setTab(t.value)}
            className={clsx(
              'flex min-h-12 flex-col items-center justify-center rounded-xl text-[12px] leading-tight font-medium transition-all md:min-h-8 md:flex-row md:gap-1.5 md:rounded-md md:text-[13px]',
              tab === t.value ? 'bg-surface-3 text-ink shadow-press' : 'text-muted',
            )}
          >
            {t.label}
            <span className="text-meta text-dim">{counts[t.value]}</span>
          </button>
        ))}
      </div>
      <p className="mt-2 px-1 text-meta text-muted">{TABS.find((t) => t.value === tab)!.hint}</p>

      {tab !== 'library' && <AddItem store={store} list={tab} />}

      <div className="mt-2">
        {groups.map(([section, list]) => (
          <section key={section}>
            <div className="px-1 pt-5 pb-2 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase md:pt-3 md:pb-1">{section}</div>
            <div className="divide-y divide-line overflow-hidden rounded-[20px] border border-line bg-surface md:rounded-lg">
              {list.map((i) => (
                <ItemRow key={i.id} item={i} tab={tab} onEdit={() => setEditing(i.id)} />
              ))}
            </div>
          </section>
        ))}
        {!groups.length && (
          <div className="mt-3">
            <Empty>Nothing here yet.</Empty>
          </div>
        )}
      </div>

      {editingStore && (
        <Panel onClose={() => setEditingStore(false)} label="Edit store">
          <PanelHeader title="Store & sections" onClose={() => setEditingStore(false)} />
          <div className="overflow-y-auto px-4 pb-6">
            <StoreEditor store={store} onDeleted={() => setEditingStore(false)} />
          </div>
        </Panel>
      )}
      {editItem && <ItemEditor item={editItem} store={store} stores={stores} onClose={() => setEditing(null)} />}
    </Page>
  )
}

function AddItem({ store, list }: { store: Store; list: ShoppingList }) {
  const [name, setName] = useState('')
  const [section, setSection] = useLocalPref<string>(`cos-section-${store.id}`, '')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const n = name.trim()
        if (!n) return
        create('shopping_items', { name: n, store_id: store.id, list, section: section || null, active: true })
        setName('')
      }}
      className="mt-3 flex gap-2"
    >
      <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Add item…" enterKeyHint="done" />
      {store.sections.length > 0 && (
        <Select value={section} onChange={(e) => setSection(e.target.value)} className="w-32 shrink-0 md:w-40">
          <option value="">No section</option>
          {store.sections.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </Select>
      )}
      <Button variant="primary" disabled={!name.trim()}>
        Add
      </Button>
    </form>
  )
}

function ItemRow({ item, tab, onEdit }: { item: ShoppingItem; tab: Tab; onEdit: () => void }) {
  const action =
    tab === 'library'
      ? { label: '+ Need it', run: () => update('shopping_items', item.id, { active: true, checked: false }), primary: true }
      : tab === 'considering'
        ? { label: 'Buy', run: () => update('shopping_items', item.id, { list: 'buy' }), primary: false }
        : tab === 'provisions'
          ? { label: 'Have it', run: () => update('shopping_items', item.id, { active: false, checked: false }), primary: false }
          : null
  return (
    <div className="flex min-h-[54px] items-center gap-2 pr-2 pl-4 md:min-h-12 md:pl-3">
      <button onClick={onEdit} className="flex min-h-12 min-w-0 flex-1 items-center gap-2 text-left">
        <span className="truncate text-[15px] md:text-[14px]">{item.name}</span>
        {item.quantity && <span className="shrink-0 text-meta text-muted">× {item.quantity}</span>}
      </button>
      {action ? (
        <button
          onClick={action.run}
          className={clsx(
            'min-h-9 shrink-0 rounded-full px-3.5 text-[13px] font-medium transition active:scale-95 md:min-h-7',
            action.primary ? 'bg-accent/15 text-accent ring-1 ring-accent/30' : 'bg-surface-2 text-muted ring-1 ring-line',
          )}
        >
          {action.label}
        </button>
      ) : (
        <IconButton label="Remove" onClick={() => trash('shopping_items', item.id, `Removed ${item.name}`)}>
          <IconX size={15} />
        </IconButton>
      )}
    </div>
  )
}

function PanelHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <div className="flex items-center px-4 py-2">
      <div className="flex-1 font-semibold">{title}</div>
      <IconButton label="Close" onClick={onClose}>
        <IconX size={18} />
      </IconButton>
    </div>
  )
}

function ItemEditor({ item, store, stores, onClose }: { item: ShoppingItem; store: Store; stores: Store[]; onClose: () => void }) {
  const set = (patch: Partial<ShoppingItem>) => update('shopping_items', item.id, patch)
  const name = useDraftField(item.name, (v) => set({ name: v.trim() || item.name }))
  const qty = useDraftField(item.quantity ?? '', (v) => set({ quantity: v.trim() || null }))
  const notes = useDraftField(item.notes ?? '', (v) => set({ notes: v || null }))
  const listValue = item.list === 'provisions' && !item.active ? 'library' : item.list
  return (
    <Panel onClose={onClose} label="Edit item">
      <PanelHeader title="Item" onClose={onClose} />
      <div className="space-y-3 overflow-y-auto px-4 pb-6">
        <Field label="Name">
          <TextInput value={name.value} onChange={(e) => name.onChange(e.target.value)} onBlur={name.onBlur} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Quantity">
            <TextInput value={qty.value} onChange={(e) => qty.onChange(e.target.value)} onBlur={qty.onBlur} placeholder="e.g. 2" />
          </Field>
          <Field label="Section">
            <Select value={item.section ?? ''} onChange={(e) => set({ section: e.target.value || null })}>
              <option value="">No section</option>
              {store.sections.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="List">
            <Select
              value={listValue}
              onChange={(e) => {
                const v = e.target.value as Tab
                set(v === 'library' ? { list: 'provisions', active: false } : { list: v, active: true })
              }}
            >
              {TABS.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Store">
            <Select value={item.store_id ?? ''} onChange={(e) => set({ store_id: e.target.value, section: null })}>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Notes">
          <TextInput value={notes.value} onChange={(e) => notes.onChange(e.target.value)} onBlur={notes.onBlur} placeholder="Brand, size…" />
        </Field>
        <Button
          variant="danger"
          onClick={() => {
            trash('shopping_items', item.id, `Deleted ${item.name}`)
            onClose()
          }}
        >
          Delete item
        </Button>
      </div>
    </Panel>
  )
}
