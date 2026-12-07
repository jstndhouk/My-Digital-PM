/*
  One trip: name, destination, dates and notes, then its bookings (by date) and packing list.
  Bookings expand in place to edit confirmation numbers, links and notes.
*/
import clsx from 'clsx'
import { format } from 'date-fns'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { create, trash, update, useTripItems, useTrips } from '@/data/api'
import type { Trip, TripItem, TripItemKind } from '@/data/types'
import { IconArrowLeft, IconCheck, IconTrash } from '@/components/icons'
import { Button, Empty, Field, IconButton, Page, SectionHeader, Select, TextInput } from '@/components/ui'
import { useDraftField } from '@/lib/hooks'
import { parseDate } from '@/lib/dates'
import { notify } from '@/lib/toast'
import { InlineAdd } from '@/routes/Inbox'
import { BOOKING_KINDS, kindInfo } from './kinds'
import { countdown } from './dates'

export default function TripDetail() {
  const { id } = useParams()
  const trip = useTrips().find((t) => t.id === id)
  if (!trip)
    return (
      <Page>
        <Link to="/travel" className="text-muted">
          ← Travel
        </Link>
        <Empty>Trip not found.</Empty>
      </Page>
    )
  return <Detail key={trip.id} trip={trip} />
}

function Detail({ trip }: { trip: Trip }) {
  const navigate = useNavigate()
  const allItems = useTripItems()
  const items = allItems.filter((i) => i.trip_id === trip.id)
  const bookings = items.filter((i) => i.kind !== 'packing')
  const packing = items.filter((i) => i.kind === 'packing').sort((a, b) => Number(a.checked) - Number(b.checked) || a.sort_order - b.sort_order)
  const set = (patch: Partial<Trip>) => update('trips', trip.id, patch)
  const name = useDraftField(trip.name, (v) => set({ name: v.trim() || 'Untitled trip' }))
  const dest = useDraftField(trip.destination ?? '', (v) => set({ destination: v.trim() || null }))
  const notes = useDraftField(trip.notes ?? '', (v) => set({ notes: v || null }))
  const soon = countdown(trip)

  return (
    <Page>
      <div className="flex items-center gap-1 pt-1">
        <Link to="/travel" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-muted hover:text-ink md:min-h-8">
          <IconArrowLeft size={16} /> Travel
        </Link>
        {soon && <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-meta font-medium text-accent">{soon}</span>}
        <IconButton
          label="Delete trip"
          className="ml-auto"
          onClick={() => {
            trash('trips', trip.id, 'Trip moved to trash')
            navigate('/travel')
          }}
        >
          <IconTrash size={16} />
        </IconButton>
      </div>
      <input
        value={name.value}
        onChange={(e) => name.onChange(e.target.value)}
        onBlur={name.onBlur}
        aria-label="Trip name"
        className="w-full bg-transparent text-xl font-semibold outline-none md:text-lg"
      />
      <div className="mt-2 grid grid-cols-2 gap-3">
        <Field label="Destination" className="col-span-2">
          <TextInput value={dest.value} onChange={(e) => dest.onChange(e.target.value)} onBlur={dest.onBlur} placeholder="City or place" />
        </Field>
        <Field label="Leave">
          <TextInput
            type="date"
            value={trip.start_date ?? ''}
            onChange={(e) => {
              const v = e.target.value || null
              set({ start_date: v, ...(v && (!trip.end_date || trip.end_date < v) ? { end_date: v } : {}) })
            }}
          />
        </Field>
        <Field label="Return">
          <TextInput type="date" value={trip.end_date ?? ''} min={trip.start_date ?? undefined} onChange={(e) => set({ end_date: e.target.value || null })} />
        </Field>
      </div>
      <textarea
        value={notes.value}
        onChange={(e) => notes.onChange(e.target.value)}
        onBlur={notes.onBlur}
        placeholder="Notes: who's going, budget, ideas…"
        className="field-sizing-content mt-3 min-h-16 w-full resize-none rounded-md border border-line bg-surface px-3 py-2 outline-none placeholder:text-dim focus:border-accent"
      />

      <SectionHeader title="Bookings" count={bookings.length} />
      {bookings.length > 0 && (
        <div className="mb-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:rounded-lg">
          {bookings.map((b) => (
            <BookingRow key={b.id} item={b} />
          ))}
        </div>
      )}
      <AddBooking trip={trip} />

      <SectionHeader title="Packing list" count={packing.length ? packing.filter((p) => !p.checked).length : undefined} />
      <InlineAdd placeholder="Add something to pack" onAdd={(title) => create('trip_items', { trip_id: trip.id, kind: 'packing', title })} />
      {packing.length > 0 ? (
        <div className="mt-2 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface md:rounded-lg">
          {packing.map((p) => (
            <PackingRow key={p.id} item={p} />
          ))}
        </div>
      ) : (
        <CopyPacking trip={trip} items={allItems} />
      )}
    </Page>
  )
}

function AddBooking({ trip }: { trip: Trip }) {
  const [kind, setKind] = useState<Exclude<TripItemKind, 'packing'>>('flight')
  const [title, setTitle] = useState('')
  const [date, setDate] = useState('')
  const [time, setTime] = useState('')
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!title.trim()) return
        create('trip_items', { trip_id: trip.id, kind, title: title.trim(), date: date || trip.start_date, start_time: time || null })
        setTitle('')
        setTime('')
      }}
      className="grid grid-cols-2 gap-2 sm:grid-cols-[8.5rem_minmax(0,1fr)_9.5rem_7rem_auto]"
    >
      <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label="Booking type">
        {BOOKING_KINDS.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </Select>
      <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Delta 1234 ATL → ORD" className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto" />
      <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Date" />
      <TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} aria-label="Time" />
      <Button variant="outline" disabled={!title.trim()}>
        Add booking
      </Button>
    </form>
  )
}

function BookingRow({ item }: { item: TripItem }) {
  const [open, setOpen] = useState(false)
  const set = (patch: Partial<TripItem>) => update('trip_items', item.id, patch)
  const title = useDraftField(item.title, (v) => set({ title: v.trim() || item.title }))
  const conf = useDraftField(item.confirmation ?? '', (v) => set({ confirmation: v.trim() || null }))
  const link = useDraftField(item.link ?? '', (v) => set({ link: v.trim() || null }))
  const notes = useDraftField(item.notes ?? '', (v) => set({ notes: v || null }))
  const k = kindInfo(item.kind)
  const when = [item.date && format(parseDate(item.date), 'EEE, MMM d'), item.start_time && clock(item.start_time)]
    .filter(Boolean)
    .join(' · ')
  const safeLink = item.link && /^https:\/\//i.test(item.link) ? item.link : null

  return (
    <div>
      <button onClick={() => setOpen(!open)} className="flex min-h-[56px] w-full items-center gap-3 px-4 text-left transition-colors hover:bg-surface-2 md:min-h-11 md:px-3">
        <span aria-hidden className="text-[18px]">
          {k.emoji}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] md:text-[13px]">{item.title}</span>
          <span className="block truncate text-[12px] text-muted md:text-meta">
            {[k.label, when, item.confirmation && `Conf. ${item.confirmation}`].filter(Boolean).join(' · ')}
          </span>
        </span>
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2 border-t border-line bg-surface-2/40 px-4 py-3 md:px-3">
          <Field label="Title" className="col-span-2">
            <TextInput value={title.value} onChange={(e) => title.onChange(e.target.value)} onBlur={title.onBlur} />
          </Field>
          <Field label="Type">
            <Select value={item.kind} onChange={(e) => set({ kind: e.target.value as TripItemKind })}>
              {BOOKING_KINDS.map((b) => (
                <option key={b.value} value={b.value}>
                  {b.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Confirmation #">
            <TextInput value={conf.value} onChange={(e) => conf.onChange(e.target.value)} onBlur={conf.onBlur} />
          </Field>
          <Field label="Date">
            <TextInput type="date" value={item.date ?? ''} onChange={(e) => set({ date: e.target.value || null })} />
          </Field>
          <Field label="Time">
            <TextInput type="time" value={item.start_time ?? ''} onChange={(e) => set({ start_time: e.target.value || null })} />
          </Field>
          <Field label="Link" className="col-span-2">
            <TextInput type="url" inputMode="url" value={link.value} onChange={(e) => link.onChange(e.target.value)} onBlur={link.onBlur} placeholder="https://…" />
          </Field>
          <textarea
            value={notes.value}
            onChange={(e) => notes.onChange(e.target.value)}
            onBlur={notes.onBlur}
            placeholder="Notes: seat, check-in time, address…"
            className="field-sizing-content col-span-2 min-h-14 w-full resize-none rounded-md border border-line bg-surface px-3 py-2 outline-none placeholder:text-dim focus:border-accent"
          />
          <div className="col-span-2 flex items-center gap-2">
            {safeLink && (
              <a href={safeLink} target="_blank" rel="noopener noreferrer" className="text-meta text-accent underline-offset-2 hover:underline">
                Open link
              </a>
            )}
            <Button variant="danger" className="ml-auto" onClick={() => trash('trip_items', item.id, 'Booking moved to trash')}>
              Delete booking
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}

function PackingRow({ item }: { item: TripItem }) {
  return (
    <div className="flex min-h-12 items-center gap-3 pr-1 pl-4 md:min-h-10 md:pl-3">
      <button
        role="checkbox"
        aria-checked={item.checked}
        aria-label={item.checked ? `Unpack ${item.title}` : `Pack ${item.title}`}
        onClick={() => update('trip_items', item.id, { checked: !item.checked })}
        className={clsx(
          'flex size-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors md:size-5',
          item.checked ? 'border-accent bg-accent text-on-accent' : 'border-line-strong',
        )}
      >
        {item.checked && <IconCheck size={13} strokeWidth={3} />}
      </button>
      <span className={clsx('min-w-0 flex-1 truncate', item.checked && 'text-dim line-through')}>{item.title}</span>
      <IconButton label={`Remove ${item.title}`} onClick={() => trash('trip_items', item.id, 'Removed from packing list')}>
        <IconTrash size={15} />
      </IconButton>
    </div>
  )
}

/** On an empty packing list: start from another trip's list (everything unchecked). */
function CopyPacking({ trip, items }: { trip: Trip; items: TripItem[] }) {
  const trips = useTrips()
  const sources = trips.filter((t) => t.id !== trip.id && items.some((i) => i.trip_id === t.id && i.kind === 'packing'))
  if (!sources.length) return null
  return (
    <div className="mt-2 flex items-center gap-2">
      <span className="text-meta text-muted">Start from:</span>
      <Select
        value=""
        className="max-w-60"
        onChange={(e) => {
          const from = items.filter((i) => i.trip_id === e.target.value && i.kind === 'packing')
          for (const p of from) create('trip_items', { trip_id: trip.id, kind: 'packing', title: p.title, sort_order: p.sort_order })
          notify(`Copied ${from.length} item${from.length === 1 ? '' : 's'}`)
        }}
      >
        <option value="">another trip’s packing list…</option>
        {sources.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </Select>
    </div>
  )
}

/** '14:05' → '2:05 PM'. */
function clock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`
}
