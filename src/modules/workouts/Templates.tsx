// Your usual workouts. Add once; plan them onto days in a tap (or drag on the Week view).
import { useState } from 'react'
import { create, trash, update, useWorkoutTemplates } from '@/data/api'
import type { WorkoutKind, WorkoutTemplate } from '@/data/types'
import { Button, Empty, IconButton, Select, TextInput } from '@/components/ui'
import { IconTrash } from '@/components/icons'
import { useDraftField } from '@/lib/hooks'
import { KINDS } from './kinds'

export function Templates() {
  const templates = useWorkoutTemplates()
  const [name, setName] = useState('')
  const [kind, setKind] = useState<WorkoutKind>('lift')
  const [minutes, setMinutes] = useState('')

  return (
    <div>
      {templates.length === 0 ? (
        <Empty>No templates yet. Add the workouts you do most, like “Upper body” or “5K run”.</Empty>
      ) : (
        <div className="divide-y divide-line rounded-2xl border border-line bg-surface md:rounded-lg">
          {templates.map((t) => (
            <TemplateRow key={t.id} t={t} />
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!name.trim()) return
          const n = Number(minutes)
          create('workout_templates', {
            name: name.trim(),
            kind,
            minutes: minutes.trim() && Number.isFinite(n) ? Math.round(n) : null,
            sort_order: (templates.at(-1)?.sort_order ?? 0) + 1,
          })
          setName('')
          setMinutes('')
        }}
        className="mt-2 grid grid-cols-[minmax(0,1fr)_6.5rem] gap-2 sm:grid-cols-[minmax(0,1fr)_7rem_5rem_auto]"
      >
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="New template, e.g. Upper body" className="col-span-2 sm:col-span-1" />
        <Select value={kind} onChange={(e) => setKind(e.target.value as WorkoutKind)}>
          {KINDS.map((k) => (
            <option key={k.value} value={k.value}>
              {k.label}
            </option>
          ))}
        </Select>
        <TextInput inputMode="numeric" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="Min" />
        <Button variant="outline" disabled={!name.trim()} className="col-span-2 sm:col-span-1">
          Add
        </Button>
      </form>
    </div>
  )
}

function TemplateRow({ t }: { t: WorkoutTemplate }) {
  const name = useDraftField(t.name, (v) => update('workout_templates', t.id, { name: v.trim() || t.name }))
  const mins = useDraftField(t.minutes == null ? '' : String(t.minutes), (v) => {
    const n = Number(v)
    update('workout_templates', t.id, { minutes: v.trim() && Number.isFinite(n) ? Math.round(n) : null })
  })
  return (
    <div className="flex min-h-12 items-center gap-2 pr-1 pl-3">
      <input
        value={name.value}
        onChange={(e) => name.onChange(e.target.value)}
        onBlur={name.onBlur}
        aria-label="Template name"
        className="min-h-11 min-w-0 flex-1 bg-transparent outline-none md:min-h-9"
      />
      <Select value={t.kind} onChange={(e) => update('workout_templates', t.id, { kind: e.target.value as WorkoutKind })} className="w-24 md:w-24">
        {KINDS.map((k) => (
          <option key={k.value} value={k.value}>
            {k.label}
          </option>
        ))}
      </Select>
      <input
        value={mins.value}
        onChange={(e) => mins.onChange(e.target.value)}
        onBlur={mins.onBlur}
        inputMode="numeric"
        aria-label="Minutes"
        placeholder="min"
        className="w-12 bg-transparent text-right text-muted tabular-nums outline-none"
      />
      <span className="text-meta text-dim">min</span>
      <IconButton label="Delete template" onClick={() => trash('workout_templates', t.id, `Deleted “${t.name}”`)}>
        <IconTrash size={15} />
      </IconButton>
    </div>
  )
}
