/*
  A week of workouts: seven days side by side on the Mac, a list on the phone.
  Tap + to add from a template (or type a one-off), tap a workout to set its time or
  change it, tick it when it's done. Used on the Workouts page and in the Weekly Review.
*/
import { format } from 'date-fns'
import clsx from 'clsx'
import { useState } from 'react'
import { create, update, useWorkoutDays, useWorkoutTemplates } from '@/data/api'
import type { ISODate, WorkoutDay } from '@/data/types'
import { Panel } from '@/components/Panel'
import { TextInput } from '@/components/ui'
import { IconCheck, IconPlus, IconX } from '@/components/icons'
import { parseDate, today } from '@/lib/dates'
import { fromTemplate, workoutMeta } from './kinds'
import { WorkoutEditor } from './WorkoutEditor'

export function WorkoutWeek({ days }: { days: ISODate[] }) {
  const all = useWorkoutDays()
  const [adding, setAdding] = useState<ISODate | null>(null)
  const [editing, setEditing] = useState<WorkoutDay | null>(null)
  const t0 = today()

  return (
    <>
      <div className="grid gap-2 md:grid-cols-7 md:gap-1.5">
        {days.map((d) => {
          const list = all.filter((w) => w.date === d)
          return (
            <section
              key={d}
              className={clsx(
                'flex flex-col rounded-2xl border bg-surface p-2.5 md:min-h-32 md:rounded-lg md:p-2',
                d === t0 ? 'border-accent/50' : 'border-line',
              )}
            >
              <div className={clsx('mb-1.5 text-[13px] font-semibold md:text-meta', d === t0 ? 'text-ink' : 'text-muted')}>
                {format(parseDate(d), 'EEE d')}
              </div>
              <div className="space-y-1">
                {list.map((w) => (
                  <WorkoutChip key={w.id} w={w} onOpen={() => setEditing(w)} />
                ))}
              </div>
              <button
                onClick={() => setAdding(d)}
                aria-label={`Add a workout on ${format(parseDate(d), 'EEEE')}`}
                className="mt-1 flex min-h-9 w-full items-center justify-center rounded-lg text-dim hover:bg-surface-2 hover:text-ink md:mt-auto md:min-h-7"
              >
                <IconPlus size={14} />
              </button>
            </section>
          )
        })}
      </div>
      {adding && <AddWorkout date={adding} onClose={() => setAdding(null)} />}
      {editing && <WorkoutEditor key={editing.id} workout={editing} onClose={() => setEditing(null)} />}
    </>
  )
}

export function WorkoutChip({ w, onOpen }: { w: WorkoutDay; onOpen: () => void }) {
  const done = Boolean(w.done_at)
  return (
    <div className={clsx('flex items-start gap-2 rounded-lg border px-2 py-1.5', done ? 'border-accent/40 bg-accent-soft' : 'border-line-strong/40 bg-surface-2')}>
      <button
        aria-label={done ? `Mark ${w.name} not done` : `Mark ${w.name} done`}
        onClick={() => update('workout_days', w.id, { done_at: done ? null : new Date().toISOString() })}
        className={clsx(
          'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-2 md:size-4',
          done ? 'border-accent bg-accent text-on-accent' : 'border-line-strong',
        )}
      >
        {done && <IconCheck size={11} strokeWidth={3.2} />}
      </button>
      <button onClick={onOpen} className="min-w-0 flex-1 text-left">
        <div className={clsx('text-[14px] leading-snug md:text-meta md:font-medium', done && 'text-muted')}>{w.name}</div>
        <div className="text-[12px] text-dim md:text-[11px]">{workoutMeta(w)}</div>
      </button>
    </div>
  )
}

function AddWorkout({ date, onClose }: { date: ISODate; onClose: () => void }) {
  const templates = useWorkoutTemplates()
  const [name, setName] = useState('')
  const title = `Workout · ${format(parseDate(date), 'EEEE')}`
  const add = (v: Partial<WorkoutDay>) => {
    create('workout_days', { date, ...v })
    onClose()
  }
  return (
    <Panel onClose={onClose} label={title} modalOnDesktop>
      <div className="p-4">
        <div className="mb-2 flex items-center">
          <div className="flex-1 font-semibold">{title}</div>
          <button onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>
        {templates.length > 0 ? (
          <div className="divide-y divide-line rounded-lg border border-line">
            {templates.map((t) => (
              <button key={t.id} onClick={() => add(fromTemplate(t))} className="block w-full px-3 py-2.5 text-left hover:bg-surface-2 md:py-2">
                <div>{t.name}</div>
                <div className="text-meta text-dim">{workoutMeta(t)}</div>
              </button>
            ))}
          </div>
        ) : (
          <p className="text-meta text-dim">No templates yet. Add your usual workouts under Templates, or type a one-off below.</p>
        )}
        <form
          className="mt-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (name.trim()) add({ name: name.trim() })
          }}
        >
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Or type a one-off (e.g. Hike with Sam)" />
        </form>
      </div>
    </Panel>
  )
}
