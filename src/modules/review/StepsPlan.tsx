// Review steps 5–8: meals, workouts (simple checklists until those modules exist),
// schedule the week, and the reflection.
import { format } from 'date-fns'
import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { useTasks } from '@/data/api'
import type { Review, ReviewAnswers, Task } from '@/data/types'
import { parseDate } from '@/lib/dates'
import { useDraftField } from '@/lib/hooks'
import { Button } from '@/components/ui'
import { GenerateList } from '@/modules/meals/GenerateList'
import { CopyLastWeek } from '@/modules/meals/CopyLastWeek'
import { PrepList } from '@/modules/meals/PrepList'
import { WeekPlan } from '@/modules/meals/WeekPlan'
import { WorkoutWeek } from '@/modules/workouts/WorkoutWeek'
import { act, AllClear, ReviewTask, saveAnswers, Stack } from './shared'
import { pastDays, plannedDays } from './week'

// ───────────── 5 & 6. Meals and workouts ─────────────

export function MealsStep({ review }: { review: Review }) {
  const days = plannedDays(review.week_of)
  const [listing, setListing] = useState(false)
  return (
    <div>
      <div className="mb-3 flex flex-wrap justify-end gap-2">
        <CopyLastWeek days={days} />
        <Button variant="primary" onClick={() => setListing(true)}>
          Shopping list
        </Button>
      </div>
      <WeekPlan days={days} />
      <PrepList key={days[0]} days={days} />
      {listing && <GenerateList days={days} onClose={() => setListing(false)} />}
    </div>
  )
}

export function WorkoutsStep({ review }: { review: Review }) {
  const days = plannedDays(review.week_of)
  return (
    <div>
      <WorkoutWeek days={days} />
      <p className="mt-2 text-meta text-dim">
        Tip: on the Mac’s Week view you can drag your workout templates onto days. Set up the Apple Calendar link in Settings to see them there too.
      </p>
    </div>
  )
}

// ───────────── 7. Schedule the week ─────────────

export function ScheduleStep({ review }: { review: Review }) {
  const tasks = useTasks()
  const days = plannedDays(review.week_of)
  const planned = useMemo(() => {
    const m = new Map(days.map((d) => [d, 0]))
    for (const t of tasks) if (t.status !== 'done' && t.scheduled_for && m.has(t.scheduled_for)) m.set(t.scheduled_for, m.get(t.scheduled_for)! + 1)
    return m
  }, [tasks, days])
  const candidates = useMemo(
    () =>
      tasks
        .filter((t) => (t.status === 'up_next' || t.status === 'in_progress') && !t.scheduled_for)
        .sort((a, b) => prio(a) - prio(b) || a.sort_order - b.sort_order),
    [tasks],
  )

  return (
    <div className="space-y-4">
      {/* The week at a glance: how much is already on each day */}
      <div className="grid grid-cols-7 gap-1.5">
        {days.map((d) => {
          const n = planned.get(d) ?? 0
          return (
            <div key={d} className="rounded-xl border border-line bg-surface px-1 py-2 text-center md:rounded-md">
              <div className="text-meta text-dim">{format(parseDate(d), 'EEE')}</div>
              <div className={clsx('text-lg font-semibold tabular-nums md:text-base', n ? 'text-ink' : 'text-dim')}>{n}</div>
            </div>
          )
        })}
      </div>

      {candidates.length === 0 ? (
        <AllClear>Everything up next already has a day.</AllClear>
      ) : (
        <Stack>
          <p className="text-meta text-dim">Up next with no day yet. Pick one, or leave it floating.</p>
          {candidates.map((t) => (
            <ReviewTask
              key={t.id}
              task={t}
              chips={days.map((d) => ({
                label: format(parseDate(d), 'EEE'),
                onClick: () => act(t, { scheduled_for: d }, `“${t.title}” on ${format(parseDate(d), 'EEEE')}`),
              }))}
            />
          ))}
        </Stack>
      )}
    </div>
  )
}

const PRIO = ['high', 'med', 'low', 'none']
const prio = (t: Task) => PRIO.indexOf(t.priority)

// ───────────── 8. Reflect ─────────────

export const PROMPTS: { key: 'went_well' | 'got_in_way' | 'matters_next'; q: string }[] = [
  { key: 'went_well', q: 'What went well this week?' },
  { key: 'got_in_way', q: 'What got in the way?' },
  { key: 'matters_next', q: 'What matters most next week?' },
]

export function useWeekStats(review: Review) {
  const tasks = useTasks()
  return useMemo(() => {
    const { from, to } = pastDays(review.week_of)
    const days = new Set(plannedDays(review.week_of))
    const completed = tasks.filter((t) => {
      const d = t.completed_at ? format(new Date(t.completed_at), 'yyyy-MM-dd') : null
      return t.status === 'done' && d && d >= from && d <= to
    }).length
    const scheduled_next_week = tasks.filter((t) => t.status !== 'done' && t.scheduled_for && days.has(t.scheduled_for)).length
    return { completed, scheduled_next_week }
  }, [tasks, review.week_of])
}

export function ReflectStep({ review }: { review: Review }) {
  const stats = useWeekStats(review)
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2">
        <Stat n={stats.completed} label="tasks finished this week" />
        <Stat n={stats.scheduled_next_week} label="planned for next week" />
      </div>
      {PROMPTS.map((p) => (
        <div key={p.key}>
          <div className="mb-1.5 font-medium">{p.q}</div>
          <Notes review={review} field={p.key} placeholder="A sentence or two is plenty" />
        </div>
      ))}
    </div>
  )
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 md:rounded-lg md:p-3">
      <div className="text-[28px] leading-none font-semibold tracking-tight tabular-nums md:text-2xl">{n}</div>
      <div className="mt-1 text-meta text-muted">{label}</div>
    </div>
  )
}

/** A notes box that saves into the review as you type. */
function Notes({ review, field, placeholder }: { review: Review; field: keyof ReviewAnswers; placeholder: string }) {
  const value = (review.answers[field] as string | undefined) ?? ''
  const draft = useDraftField(value, (v) => saveAnswers(review.id, { [field]: v }))
  return (
    <textarea
      value={draft.value}
      onChange={(e) => draft.onChange(e.target.value)}
      onBlur={draft.onBlur}
      placeholder={placeholder}
      rows={3}
      className="w-full resize-y rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[16px] outline-none placeholder:text-dim focus:border-accent/60 md:rounded-md md:py-2 md:text-card"
    />
  )
}
