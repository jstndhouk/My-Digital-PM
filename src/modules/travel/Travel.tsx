/*
  Travel: your trips, soonest first. Each trip holds its bookings (flights, lodging,
  cars, activities) and a packing list. Past trips are tucked away below.
*/
import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { create, useTripItems, useTrips } from '@/data/api'
import type { Trip } from '@/data/types'
import { Empty, Page, PageHeader, SectionHeader } from '@/components/ui'
import { IconChevronRight } from '@/components/icons'
import { InlineAdd } from '@/routes/Inbox'
import { countdown, tripPhase, tripRange } from './dates'

export default function Travel() {
  const trips = useTrips()
  const items = useTripItems()
  const navigate = useNavigate()
  const [showPast, setShowPast] = useState(false)

  const counts = useMemo(() => {
    const m = new Map<string, { bookings: number; packed: number; packing: number }>()
    for (const i of items) {
      const c = m.get(i.trip_id) ?? { bookings: 0, packed: 0, packing: 0 }
      if (i.kind === 'packing') {
        c.packing++
        if (i.checked) c.packed++
      } else c.bookings++
      m.set(i.trip_id, c)
    }
    return m
  }, [items])

  const ahead = trips.filter((t) => tripPhase(t) !== 'past')
  const past = trips.filter((t) => tripPhase(t) === 'past').reverse()

  const row = (t: Trip) => {
    const c = counts.get(t.id)
    const meta = [
      tripRange(t),
      c?.bookings ? `${c.bookings} booking${c.bookings === 1 ? '' : 's'}` : '',
      c?.packing ? `packed ${c.packed}/${c.packing}` : '',
    ].filter(Boolean)
    const soon = countdown(t)
    return (
      <Link key={t.id} to={`/travel/${t.id}`} className="flex min-h-[60px] items-center gap-3 px-4 transition-colors hover:bg-surface-2 active:bg-surface-2 md:min-h-12 md:px-3">
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-medium md:text-[13px]">
            {t.name}
            {t.destination && <span className="text-muted"> · {t.destination}</span>}
          </span>
          {meta.length > 0 && <span className="block truncate text-[12px] text-muted md:text-meta">{meta.join(' · ')}</span>}
        </span>
        {soon && <span className="shrink-0 rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-medium text-accent md:text-meta">{soon}</span>}
        <IconChevronRight size={16} className="shrink-0 text-dim" />
      </Link>
    )
  }

  return (
    <Page>
      <PageHeader title="Travel" />
      <InlineAdd
        placeholder="New trip, e.g. Chicago weekend"
        onAdd={(name) => navigate(`/travel/${create('trips', { name, sort_order: Date.now() }).id}`)}
      />
      <div className="mt-3">
        {ahead.length === 0 ? (
          <Empty>No trips planned. Add one above, then fill in dates, bookings and a packing list.</Empty>
        ) : (
          <div className="rise divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:rounded-lg">{ahead.map(row)}</div>
        )}
      </div>
      {past.length > 0 && (
        <>
          <SectionHeader
            title="Past trips"
            count={past.length}
            right={
              <button onClick={() => setShowPast(!showPast)} className="min-h-11 px-1 text-meta text-muted hover:text-ink md:min-h-7">
                {showPast ? 'Hide' : 'Show'}
              </button>
            }
          />
          {showPast && <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:rounded-lg">{past.map(row)}</div>}
        </>
      )}
    </Page>
  )
}
