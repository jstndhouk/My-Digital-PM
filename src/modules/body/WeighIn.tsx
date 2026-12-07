// Today's weigh-in (roadmap 5.3): type a weight, optionally body fat / lean / muscle from
// the scale's app. Shows the 7-day average and the change from the week before, because a
// single day's reading swings with water and meals. Apple Health sync comes later.
import clsx from 'clsx'
import { useState } from 'react'
import { create, trash, update, useBodyStats } from '@/data/api'
import type { BodyStat } from '@/data/types'
import { Button, TextInput } from '@/components/ui'
import { today } from '@/lib/dates'
import { signed } from '@/modules/meals/plan'
import { lb, weightTrend } from './trend'

const FIELDS = [
  { key: 'weight', label: 'Weight', unit: 'lb' },
  { key: 'body_fat', label: 'Body fat', unit: '%' },
  { key: 'lean_mass', label: 'Lean mass', unit: 'lb' },
  { key: 'muscle_mass', label: 'Muscle', unit: 'lb' },
] as const
type Field = (typeof FIELDS)[number]['key']

export function WeighIn() {
  const rows = useBodyStats()
  const t = today()
  const mine = rows.filter((r) => r.date === t).at(-1) // latest saved wins
  const trend = weightTrend(rows, t)
  const [editing, setEditing] = useState(false)

  return (
    <section className="rise mt-3">
      <h2 className="mb-1.5 px-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Weigh-in</h2>
      {mine && !editing ? (
        <button
          onClick={() => setEditing(true)}
          className="shadow-press flex w-full items-center gap-3 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-left hover:bg-surface-2 md:rounded-lg md:px-3 md:py-2"
        >
          <div className="min-w-0 flex-1">
            <div className="text-[17px] font-semibold tabular-nums md:text-[14px]">{mine.weight != null ? `${lb(mine.weight)} lb` : '—'}</div>
            <Extras r={mine} />
          </div>
          <Trend {...trend} />
        </button>
      ) : (
        <Form existing={mine} trend={trend} onDone={() => setEditing(false)} />
      )}
    </section>
  )
}

function Extras({ r }: { r: BodyStat }) {
  const parts = [
    r.body_fat != null && `Body fat ${r.body_fat}%`,
    r.lean_mass != null && `Lean ${lb(r.lean_mass)} lb`,
    r.muscle_mass != null && `Muscle ${lb(r.muscle_mass)} lb`,
  ].filter(Boolean)
  return parts.length ? <div className="truncate text-[13px] text-dim tabular-nums md:text-meta">{parts.join(' · ')}</div> : null
}

function Trend({ avg, n, change }: ReturnType<typeof weightTrend>) {
  if (avg == null) return null
  return (
    <div className="shrink-0 text-right text-[13px] leading-tight tabular-nums md:text-meta">
      <div className="text-muted">7-day avg {lb(avg)}</div>
      <div className="text-dim">
        {change != null ? `${signed(Math.round(change * 10) / 10)} lb vs last week` : `${n} reading${n === 1 ? '' : 's'} so far`}
      </div>
    </div>
  )
}

function Form({ existing, trend, onDone }: { existing?: BodyStat; trend: ReturnType<typeof weightTrend>; onDone: () => void }) {
  const [vals, setVals] = useState<Record<Field, string>>(() => ({
    weight: existing?.weight?.toString() ?? '',
    body_fat: existing?.body_fat?.toString() ?? '',
    lean_mass: existing?.lean_mass?.toString() ?? '',
    muscle_mass: existing?.muscle_mass?.toString() ?? '',
  }))
  const [more, setMore] = useState(Boolean(existing && (existing.body_fat ?? existing.lean_mass ?? existing.muscle_mass) != null))
  const num = (v: string, lo: number, hi: number) => {
    const n = Math.round(Number(v) * 10) / 10
    return v.trim() && Number.isFinite(n) && n >= lo && n <= hi ? n : null
  }
  const next = {
    weight: num(vals.weight, 50, 700),
    body_fat: num(vals.body_fat, 1, 75),
    lean_mass: num(vals.lean_mass, 20, 500),
    muscle_mass: num(vals.muscle_mass, 20, 400),
  }
  const ok = Object.values(next).some((v) => v != null)
  const save = () => {
    if (!ok) return
    if (existing) update('body_stats', existing.id, { ...next, source: 'manual' })
    else create('body_stats', { date: today(), ...next })
    onDone()
  }
  const shown = more ? FIELDS : FIELDS.slice(0, 1)

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
      className="shadow-press rounded-2xl border border-line bg-surface p-3 md:rounded-lg md:p-2.5"
    >
      <div className={clsx('grid gap-2', more ? 'grid-cols-2 md:grid-cols-4' : 'grid-cols-1')}>
        {shown.map((f) => (
          <label key={f.key} className="block">
            {more && (
              <span className="mb-1 block text-[12px] text-dim">
                {f.label} ({f.unit})
              </span>
            )}
            <TextInput
              inputMode="decimal"
              value={vals[f.key]}
              onChange={(e) => setVals((v) => ({ ...v, [f.key]: e.target.value.replace(/[^0-9.]/g, '') }))}
              placeholder={more ? '–' : 'Today’s weight (lb)'}
              aria-label={`${f.label} (${f.unit})`}
              className="tabular-nums"
            />
          </label>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => setMore(!more)} className="min-h-8 rounded-md px-1 text-[13px] text-muted hover:text-ink md:min-h-7 md:text-meta">
          {more ? 'Weight only' : '+ Body fat, lean, muscle'}
        </button>
        {!existing && <Trend {...trend} />}
        <div className="ml-auto flex gap-2">
          {existing && (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                trash('body_stats', existing.id, 'Removed today’s weigh-in')
                onDone()
              }}
            >
              Remove
            </Button>
          )}
          {existing && (
            <Button type="button" variant="outline" onClick={onDone}>
              Cancel
            </Button>
          )}
          <Button variant="primary" disabled={!ok}>
            Save
          </Button>
        </div>
      </div>
    </form>
  )
}
