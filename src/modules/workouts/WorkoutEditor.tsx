// Edit one planned workout: name, type, day, time (blank = all day), length, done.
import { useState } from 'react'
import { trash, update } from '@/data/api'
import type { WorkoutDay, WorkoutKind } from '@/data/types'
import { Panel } from '@/components/Panel'
import { Button, Field, Select, TextInput } from '@/components/ui'
import { IconTrash, IconX } from '@/components/icons'
import { KINDS } from './kinds'

export function WorkoutEditor({ workout, onClose }: { workout: WorkoutDay; onClose: () => void }) {
  const [name, setName] = useState(workout.name)
  const [kind, setKind] = useState<WorkoutKind>(workout.kind)
  const [date, setDate] = useState(workout.date)
  const [time, setTime] = useState(workout.start_time ?? '')
  const [minutes, setMinutes] = useState(workout.minutes == null ? '' : String(workout.minutes))
  const [done, setDone] = useState(Boolean(workout.done_at))

  function save() {
    const n = Number(minutes)
    update('workout_days', workout.id, {
      name: name.trim() || workout.name,
      kind,
      date: date || workout.date,
      start_time: /^\d{2}:\d{2}$/.test(time) ? time : null,
      minutes: minutes.trim() && Number.isFinite(n) ? Math.round(n) : null,
      done_at: done ? (workout.done_at ?? new Date().toISOString()) : null,
    })
    onClose()
  }

  return (
    <Panel onClose={onClose} label="Workout" modalOnDesktop>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        className="space-y-3 p-4"
      >
        <div className="flex items-center">
          <div className="flex-1 text-meta font-medium tracking-wide text-dim uppercase">Workout</div>
          <button
            type="button"
            aria-label="Delete workout"
            onClick={() => {
              trash('workout_days', workout.id, `Removed ${workout.name}`)
              onClose()
            }}
            className="inline-flex size-11 items-center justify-center text-muted hover:text-danger md:size-8"
          >
            <IconTrash size={16} />
          </button>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="w-full bg-transparent text-[20px] font-semibold tracking-tight outline-none md:text-lg"
        />
        <div className="grid grid-cols-2 gap-2">
          <Field label="Type">
            <Select value={kind} onChange={(e) => setKind(e.target.value as WorkoutKind)}>
              {KINDS.map((k) => (
                <option key={k.value} value={k.value}>
                  {k.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Minutes">
            <TextInput inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </Field>
          <Field label="Day">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Time (blank = all day)">
            <TextInput type="time" value={time} onChange={(e) => setTime(e.target.value)} />
          </Field>
        </div>
        <label className="flex cursor-pointer items-center gap-3">
          <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} className="size-5 accent-[var(--color-accent)] md:size-4" />
          Done
        </label>
        <div className="flex gap-2 pt-1">
          {time && (
            <Button type="button" variant="ghost" onClick={() => setTime('')}>
              Make it all day
            </Button>
          )}
          <Button variant="primary" className="ml-auto px-5">
            Save
          </Button>
        </div>
      </form>
    </Panel>
  )
}
