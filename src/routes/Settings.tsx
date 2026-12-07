import { useState } from 'react'
import { create, trash, update, useAreas, usePeople, useStores } from '@/data/api'
import type { Area, Person } from '@/data/types'
import { queryClient } from '@/data/sync'
import { IconChevronDown, IconChevronUp, IconTrash } from '@/components/icons'
import { ApiKeys } from '@/components/ApiKeys'
import { NotificationSettings } from '@/components/NotificationSettings'
import { StoreEditor } from '@/components/StoreEditor'
import { Button, IconButton, Page, PageHeader, SectionHeader, Segmented, TextInput } from '@/components/ui'
import { setPassword, signOut } from '@/lib/auth'
import { useDraftField } from '@/lib/hooks'
import { setThemePref, useThemePref } from '@/lib/theme'
import { DashboardSettings } from '@/modules/dashboard/DashboardSettings'
import { HealthSettings } from '@/modules/meals/HealthSettings'
import { FeedSettings } from '@/modules/workouts/FeedSettings'
import { InlineAdd } from './Inbox'

const COLORS = ['#60a5fa', '#2dd4bf', '#a78bfa', '#fbbf24', '#f472b6', '#f87171', '#34d399', '#fb923c']

export default function Settings() {
  const areas = useAreas()
  const people = usePeople()
  const stores = useStores()
  const [storeId, setStoreId] = useState<string | null>(null)
  const store = stores.find((s) => s.id === storeId)

  function moveArea(i: number, d: -1 | 1) {
    const a = areas[i]
    const b = areas[i + d]
    if (!a || !b) return
    update('areas', a.id, { sort_order: b.sort_order })
    update('areas', b.id, { sort_order: a.sort_order })
  }

  return (
    <Page>
      <PageHeader title="Settings" />

      <SectionHeader title="Areas" />
      <div className="divide-y divide-line rounded-lg border border-line bg-surface">
        {areas.map((a, i) => (
          <AreaRow key={a.id} area={a} first={i === 0} last={i === areas.length - 1} onMove={(d) => moveArea(i, d)} />
        ))}
      </div>
      <div className="mt-2">
        <InlineAdd
          placeholder="New area"
          onAdd={(name) =>
            create('areas', { name, color: COLORS[areas.length % COLORS.length], sort_order: (areas.at(-1)?.sort_order ?? 0) + 1 })
          }
        />
      </div>

      <SectionHeader title="People" />
      <div className="divide-y divide-line rounded-lg border border-line bg-surface">
        {people.map((p) => (
          <PersonRow key={p.id} person={p} />
        ))}
      </div>
      <div className="mt-2">
        <InlineAdd placeholder="New person" onAdd={(name) => create('people', { name })} />
      </div>

      <SectionHeader title="Stores" />
      <div className="flex flex-wrap gap-1.5">
        {stores.map((s) => (
          <Button key={s.id} variant={s.id === storeId ? 'primary' : 'outline'} onClick={() => setStoreId(s.id === storeId ? null : s.id)}>
            {s.name}
          </Button>
        ))}
      </div>
      {store && (
        <div className="mt-3 rounded-lg border border-line bg-surface p-3">
          <StoreEditor key={store.id} store={store} onDeleted={() => setStoreId(null)} />
        </div>
      )}
      <div className="mt-2">
        <InlineAdd
          placeholder="New store"
          onAdd={(name) => setStoreId(create('stores', { name, sort_order: (stores.at(-1)?.sort_order ?? 0) + 1 }).id)}
        />
      </div>

      <SectionHeader title="Notifications" />
      <NotificationSettings />

      <SectionHeader title="Capture keys (Shortcuts and Siri)" />
      <ApiKeys />

      <SectionHeader title="Password" />
      <PasswordForm />

      <SectionHeader title="Appearance" />
      <AppearancePicker />

      <SectionHeader title="Dashboard" />
      <DashboardSettings />

      <SectionHeader title="Workouts in Apple Calendar" />
      <FeedSettings />

      <SectionHeader title="Food to Apple Health" />
      <HealthSettings />

      <SectionHeader title="This device" />
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => void queryClient.invalidateQueries()}>
          Refresh all data
        </Button>
        <Button
          variant="danger"
          onClick={() => confirm('Sign out on this device? Unsynced changes will be lost.') && void signOut()}
        >
          Sign out
        </Button>
      </div>
      <p className="mt-6 text-meta text-dim">Chief of Stuff v2 · build {__BUILD_ID__}</p>
    </Page>
  )
}

function AppearancePicker() {
  const pref = useThemePref()
  return (
    <div className="max-w-sm">
      <Segmented
        value={pref}
        onChange={setThemePref}
        options={[
          { value: 'system', label: 'System' },
          { value: 'light', label: 'Light' },
          { value: 'dark', label: 'Dark' },
        ]}
      />
      <p className="mt-1.5 text-meta text-dim">Saved on this device. System follows your phone or Mac.</p>
    </div>
  )
}

function PasswordForm() {
  const [pw, setPw] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault()
        setBusy(true)
        const { error } = await setPassword(pw)
        setBusy(false)
        setMsg(error ? error.message : 'Password saved. Use it to sign in on your iPhone.')
        if (!error) setPw('')
      }}
      className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3"
    >
      <p className="text-meta text-muted">
        Used to sign in on the iPhone home-screen app (email links open in Safari instead).
      </p>
      <div className="flex gap-2">
        <TextInput
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="New password (8+ characters)"
        />
        <Button variant="primary" disabled={busy || pw.length < 8}>
          {busy ? 'Saving…' : 'Save'}
        </Button>
      </div>
      {msg && <p className="text-meta text-muted">{msg}</p>}
    </form>
  )
}

function AreaRow({ area, first, last, onMove }: { area: Area; first: boolean; last: boolean; onMove: (d: -1 | 1) => void }) {
  const name = useDraftField(area.name, (v) => update('areas', area.id, { name: v.trim() || 'Area' }))
  return (
    <div className="flex min-h-11 items-center gap-2 pl-3">
      <label className="relative size-4 shrink-0 cursor-pointer rounded-full" style={{ background: area.color }}>
        <input
          type="color"
          value={area.color}
          onChange={(e) => update('areas', area.id, { color: e.target.value })}
          className="absolute inset-0 opacity-0"
        />
      </label>
      <input
        value={name.value}
        onChange={(e) => name.onChange(e.target.value)}
        onBlur={name.onBlur}
        className="min-h-11 min-w-0 flex-1 bg-transparent outline-none md:min-h-9"
      />
      <IconButton label="Move up" disabled={first} onClick={() => onMove(-1)}>
        <IconChevronUp size={16} />
      </IconButton>
      <IconButton label="Move down" disabled={last} onClick={() => onMove(1)}>
        <IconChevronDown size={16} />
      </IconButton>
      <IconButton label="Delete area" onClick={() => trash('areas', area.id, 'Area moved to trash')}>
        <IconTrash size={15} />
      </IconButton>
    </div>
  )
}

function PersonRow({ person }: { person: Person }) {
  const name = useDraftField(person.name, (v) => update('people', person.id, { name: v.trim() || 'Someone' }))
  return (
    <div className="flex min-h-11 items-center gap-2 pl-3">
      <input
        value={name.value}
        onChange={(e) => name.onChange(e.target.value)}
        onBlur={name.onBlur}
        className="min-h-11 min-w-0 flex-1 bg-transparent outline-none md:min-h-9"
      />
      <IconButton label="Delete person" onClick={() => trash('people', person.id, 'Person moved to trash')}>
        <IconTrash size={15} />
      </IconButton>
    </div>
  )
}
