import { useState } from 'react'
import { update } from '@/data/api'
import type { Task } from '@/data/types'
import { parseDate, today } from '@/lib/dates'
import { describe, firstOccurrence, formatRule, parseRule, readRepeat, type Mode, type Rule } from '@/lib/recurrence'
import { Field, Segmented, Select, TextInput } from './ui'

const DAY = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

function presets(task: Task): [string, Rule][] {
  const d = parseDate(task.scheduled_for ?? task.due_date ?? today())
  return [
    ['Daily', { freq: 'DAILY', interval: 1 }],
    ['Every weekday', { freq: 'WEEKLY', interval: 1, byDay: [1, 2, 3, 4, 5] }],
    [`Every ${DAY[d.getDay()]}`, { freq: 'WEEKLY', interval: 1, byDay: [d.getDay()] }],
    ['Every 2 weeks', { freq: 'WEEKLY', interval: 2 }],
    [describe({ freq: 'MONTHLY', interval: 1, byMonthDay: d.getDate() }), { freq: 'MONTHLY', interval: 1, byMonthDay: d.getDate() }],
    ['Every 3 months', { freq: 'MONTHLY', interval: 3 }],
    ['Yearly', { freq: 'YEARLY', interval: 1 }],
  ]
}

/** Repeat picker: presets, a "custom" box that understands "every 3 days", and on-schedule vs after-done. */
export function RepeatField({ task }: { task: Task }) {
  const rule = parseRule(task.recurrence_rule)
  const mode: Mode = task.recurrence_mode ?? 'fixed'
  const list = presets(task)
  const current = rule ? formatRule(rule) : ''
  const presetIndex = list.findIndex(([, r]) => formatRule(r) === current)
  const [custom, setCustom] = useState(false)
  const [text, setText] = useState('')
  const typed = text.trim() ? readRepeat(text.trim().toLowerCase().split(/\s+/)) : null

  function apply(r: Rule | null, m: Mode = mode) {
    if (!r) return update('tasks', task.id, { recurrence_rule: null, recurrence_mode: null })
    const patch: Partial<Task> = { recurrence_rule: formatRule(r), recurrence_mode: m }
    // A repeating task needs a date to repeat from.
    if (!task.scheduled_for && !task.due_date) {
      patch.scheduled_for = m === 'after_completion' ? today() : firstOccurrence(r, today())
      if (task.status === 'inbox' || task.status === 'backlog') patch.status = 'up_next'
    }
    update('tasks', task.id, patch)
  }

  const showCustom = custom || (rule && presetIndex < 0)
  return (
    <Field label="Repeat">
      <div className="grid gap-2">
        <Select
          value={showCustom ? 'custom' : presetIndex >= 0 ? String(presetIndex) : ''}
          onChange={(e) => {
            const v = e.target.value
            if (v === 'custom') {
              setCustom(true)
              setText(rule ? describe(rule).toLowerCase() : '')
            } else {
              setCustom(false)
              apply(v === '' ? null : list[Number(v)][1])
            }
          }}
        >
          <option value="">Doesn’t repeat</option>
          {list.map(([label], i) => (
            <option key={label} value={String(i)}>
              {label}
            </option>
          ))}
          <option value="custom">{rule && presetIndex < 0 ? describe(rule) : 'Custom…'}</option>
        </Select>
        {showCustom && (
          <div>
            <TextInput
              value={text}
              onChange={(e) => setText(e.target.value)}
              onBlur={() => typed && apply(typed.rule, typed.mode)}
              onKeyDown={(e) => e.key === 'Enter' && typed && apply(typed.rule, typed.mode)}
              placeholder="every 3 days, every mon and thu, monthly on the 15th"
            />
            <div className="mt-1 text-meta text-muted">
              {text.trim() ? (typed ? `✓ ${describe(typed.rule, typed.mode)}` : 'Not sure what that means yet') : rule ? describe(rule, mode) : ''}
            </div>
          </div>
        )}
        {rule && (
          <Segmented<Mode>
            value={mode}
            onChange={(m) => apply(rule, m)}
            options={[
              { value: 'fixed', label: 'On schedule' },
              { value: 'after_completion', label: 'After done' },
            ]}
          />
        )}
      </div>
    </Field>
  )
}
