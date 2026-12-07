import { addDays, addWeeks, format, startOfWeek } from 'date-fns'
import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { create, scheduleTask, update, useTasks, useWorkoutDays, useWorkoutTemplates } from '@/data/api'
import type { Task, WorkoutDay } from '@/data/types'
import { Draggable, DraggableTask, DropZone, TaskDnd } from '@/components/dnd'
import { fromTemplate, workoutMeta } from '@/modules/workouts/kinds'
import { WorkoutChip } from '@/modules/workouts/WorkoutWeek'
import { WorkoutEditor } from '@/modules/workouts/WorkoutEditor'
import { IconChevronLeft, IconChevronRight } from '@/components/icons'
import { TaskList, useOpenTask } from '@/components/TaskList'
import { Button, IconButton, Page, PageHeader, SectionHeader } from '@/components/ui'
import { toISODate, today } from '@/lib/dates'
import { useIsDesktop, useLocalPref } from '@/lib/hooks'

export default function Week() {
  const tasks = useTasks()
  const desktop = useIsDesktop()
  const [offset, setOffset] = useLocalPref('cos-week-offset', 0)
  const { open, openId } = useOpenTask()
  const t = today()
  const workouts = useWorkoutDays()
  const templates = useWorkoutTemplates()
  const [editingWorkout, setEditingWorkout] = useState<WorkoutDay | null>(null)
  const workoutsOn = (iso: string) => workouts.filter((w) => w.date === iso)
  const editor = editingWorkout && (
    <WorkoutEditor key={editingWorkout.id} workout={editingWorkout} onClose={() => setEditingWorkout(null)} />
  )

  const days = useMemo(() => {
    const start = startOfWeek(addWeeks(new Date(), offset), { weekStartsOn: 1 })
    return Array.from({ length: 7 }, (_, i) => addDays(start, i))
  }, [offset])

  const byDay = useMemo(() => {
    const m = new Map<string, Task[]>()
    for (const x of tasks) {
      if (!x.scheduled_for) continue
      m.set(x.scheduled_for, [...(m.get(x.scheduled_for) ?? []), x])
    }
    for (const list of m.values()) list.sort((a, b) => Number(a.status === 'done') - Number(b.status === 'done') || a.sort_order - b.sort_order)
    return m
  }, [tasks])

  const unscheduled = useMemo(
    () => tasks.filter((x) => !x.scheduled_for && (x.status === 'up_next' || x.status === 'in_progress')),
    [tasks],
  )

  const header = (
    <PageHeader
      title="Week"
      subtitle={`${format(days[0], 'MMM d')} – ${format(days[6], 'MMM d')}`}
      right={
        <>
          <IconButton label="Previous week" onClick={() => setOffset(offset - 1)}>
            <IconChevronLeft />
          </IconButton>
          <Button variant="outline" onClick={() => setOffset(0)} disabled={offset === 0}>
            This week
          </Button>
          <IconButton label="Next week" onClick={() => setOffset(offset + 1)}>
            <IconChevronRight />
          </IconButton>
        </>
      }
    />
  )

  if (!desktop) {
    // Phone: a simple day-by-day list. Swipe left on a card to reschedule.
    return (
      <Page>
        {header}
        {days.map((d) => {
          const iso = toISODate(d)
          const ws = workoutsOn(iso)
          const list = byDay.get(iso) ?? []
          return (
            <section key={iso}>
              <SectionHeader title={`${format(d, 'EEEE d')}${iso === t ? ' · Today' : ''}`} count={list.length || undefined} />
              {ws.length > 0 && (
                <div className="mb-2 space-y-1.5">
                  {ws.map((w) => (
                    <WorkoutChip key={w.id} w={w} onOpen={() => setEditingWorkout(w)} />
                  ))}
                </div>
              )}
              <TaskList tasks={list} empty={ws.length ? undefined : <div className="px-1 text-meta text-dim">—</div>} />
            </section>
          )
        })}
        {editor}
      </Page>
    )
  }

  return (
    <Page wide>
      {header}
      <TaskDnd
        tasks={tasks}
        onDrop={(task, zone) => scheduleTask(task, zone === 'none' ? null : zone)}
        onDropOther={(id, zone) => {
          if (zone === 'none') return
          if (id.startsWith('tpl:')) {
            const tpl = templates.find((x) => x.id === id.slice(4))
            if (tpl) create('workout_days', { date: zone, ...fromTemplate(tpl) })
          } else if (id.startsWith('wd:')) {
            update('workout_days', id.slice(3), { date: zone })
          }
        }}
        renderOther={(id) => {
          const item = id.startsWith('tpl:') ? templates.find((x) => x.id === id.slice(4)) : workouts.find((x) => x.id === id.slice(3))
          return item ? (
            <div className="rounded-lg border border-accent/50 bg-surface-2 px-2.5 py-1.5">
              <div className="text-meta font-medium">{item.name}</div>
              <div className="text-[11px] text-dim">{workoutMeta(item)}</div>
            </div>
          ) : null
        }}
      >
        {templates.length > 0 && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-meta font-semibold tracking-wider text-muted uppercase">Workouts</span>
            {templates.map((tpl) => (
              <Draggable key={tpl.id} id={`tpl:${tpl.id}`} className="cursor-grab">
                <span className="inline-flex min-h-7 items-center rounded-full border border-line-strong/50 bg-surface-2 px-3 text-meta">{tpl.name}</span>
              </Draggable>
            ))}
            <span className="text-meta text-dim">drag onto a day ·</span>
            <Link to="/workouts" className="text-meta text-muted hover:text-ink hover:underline">
              Edit
            </Link>
          </div>
        )}
        <div className="flex gap-2">
          <DropZone
            id="none"
            className={clsx(
              'shrink-0 rounded-lg border border-dashed border-line p-1.5 transition-[width] duration-200',
              unscheduled.length ? 'w-48' : 'w-28',
            )}
          >
            <div className="mb-2 px-1 text-meta font-semibold tracking-wider text-muted uppercase">
              {unscheduled.length ? 'Up next · unscheduled' : 'Up next'}
            </div>
            {!unscheduled.length && <div className="px-1 text-meta text-dim">Drop here to unschedule</div>}
            <div className="flex flex-col gap-1.5">
              {unscheduled.map((x) => (
                <DraggableTask key={x.id} task={x} onOpen={open} selected={x.id === openId} compact />
              ))}
            </div>
          </DropZone>
          <div className="grid min-w-0 flex-1 grid-cols-7 gap-2">
            {days.map((d) => {
              const iso = toISODate(d)
              const list = byDay.get(iso) ?? []
              return (
                <DropZone
                  key={iso}
                  id={iso}
                  className={clsx(
                    'min-h-[60vh] min-w-0 rounded-lg border p-1.5',
                    iso === t ? 'border-accent/40 bg-accent/[0.03]' : 'border-line',
                  )}
                >
                  <div className={clsx('mb-2 px-1 text-meta font-semibold', iso === t ? 'text-accent' : 'text-muted')}>
                    {format(d, 'EEE d')}
                  </div>
                  {workoutsOn(iso).length > 0 && (
                    <div className="mb-1.5 flex flex-col gap-1">
                      {workoutsOn(iso).map((w) => (
                        <Draggable key={w.id} id={`wd:${w.id}`}>
                          <WorkoutChip w={w} onOpen={() => setEditingWorkout(w)} />
                        </Draggable>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-col gap-1.5">
                    {list.map((x) => (
                      <DraggableTask key={x.id} task={x} onOpen={open} selected={x.id === openId} compact hideDate />
                    ))}
                  </div>
                </DropZone>
              )
            })}
          </div>
        </div>
      </TaskDnd>
      {editor}
    </Page>
  )
}
