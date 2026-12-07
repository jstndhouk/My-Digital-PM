import clsx from 'clsx'
import { memo, useRef, useState } from 'react'
import { scheduleTask, setTaskDone } from '@/data/api'
import { useLookups } from '@/data/lookups'
import type { Task } from '@/data/types'
import { useIsCursor } from '@/lib/cursor'
import { friendlyDate, isPast, today } from '@/lib/dates'
import { describe as describeRepeat, parseRule } from '@/lib/recurrence'
import { IconBlock, IconCalendar, IconCart, IconCheck, IconFlag, IconRepeat } from './icons'
import { ScheduleMenu } from './ScheduleMenu'

/** Priority is the colour of the checkbox ring (High also gets a "High" tag, so it never relies on colour alone). */
export const PRIORITY_RING: Record<Task['priority'], string> = {
  none: 'border-line-strong',
  low: 'border-prio-low',
  med: 'border-prio-med',
  high: 'border-prio-high',
}

/** Time for the check animation to play before the task moves sections. */
const COMPLETE_MS = 420

const SWIPE = 80

interface Props {
  task: Task
  onOpen: (id: string) => void
  /** Hide meta that's obvious from context */
  hideArea?: boolean
  hideProject?: boolean
  /** Hide the scheduled-date chip (e.g. in a Week day column, which already says the day) */
  hideDate?: boolean
  /** Narrow-column layout (Week view): small inline checkbox, title clamped to 2 lines */
  compact?: boolean
  /** Swipe gestures (phone). Off on the Board where touch-drag moves cards. */
  swipe?: boolean
  selected?: boolean
  className?: string
}

export const TaskCard = memo(function TaskCard({
  task,
  onOpen,
  hideArea,
  hideProject,
  hideDate,
  compact,
  swipe = true,
  selected,
  className,
}: Props) {
  const { areas, projects, people, subtasks, storeRemaining, stores } = useLookups()
  const [dx, setDx] = useState(0)
  const [scheduling, setScheduling] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [completing, setCompleting] = useState(false)
  const isCursor = useIsCursor(task.id)
  const drag = useRef<{ x: number; y: number; lock: 'x' | 'y' | null } | null>(null)
  const swiped = useRef(false)

  const done = task.status === 'done' || completing

  /** Completing plays a short animation first; reopening is instant. */
  function toggleDone() {
    if (task.status === 'done') return setTaskDone(task, false)
    if (completing) return
    setCompleting(true)
    setTimeout(() => {
      setTaskDone(task, true)
      setCompleting(false)
    }, COMPLETE_MS)
  }
  const area = task.area_id ? areas.get(task.area_id) : undefined
  const project = task.project_id ? projects.get(task.project_id) : undefined
  const person = task.person_id ? people.get(task.person_id) : undefined
  const sub = subtasks.get(task.id)
  const overdueDue = !done && isPast(task.due_date)
  const store = task.store_id ? stores.get(task.store_id) : undefined

  function onPointerDown(e: React.PointerEvent) {
    if (!swipe || e.pointerType !== 'touch') return
    drag.current = { x: e.clientX, y: e.clientY, lock: null }
    swiped.current = false
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    const ddx = e.clientX - d.x
    const ddy = e.clientY - d.y
    if (!d.lock) {
      if (Math.abs(ddx) > 10 && Math.abs(ddx) > Math.abs(ddy)) d.lock = 'x'
      else if (Math.abs(ddy) > 10) d.lock = 'y'
    }
    if (d.lock === 'x') {
      swiped.current = true
      setDragging(true)
      setDx(Math.max(-140, Math.min(140, ddx)))
    }
  }
  function onPointerEnd() {
    if (!drag.current) return
    drag.current = null
    setDragging(false)
    if (dx > SWIPE) toggleDone()
    else if (dx < -SWIPE) setScheduling(true)
    setDx(0)
  }

  return (
    <>
      <div
        className={clsx('relative overflow-hidden rounded-2xl md:rounded-xl', className)}
        style={completing ? { animation: `cos-done-out .22s ease-in ${COMPLETE_MS - 220}ms both` } : undefined}
      >
        {dx !== 0 && (
          <div
            className={clsx(
              'absolute inset-0 flex items-center px-5 text-[13px] font-semibold transition-colors',
              dx > 0
                ? clsx('justify-start', dx > SWIPE ? 'bg-accent text-on-accent' : 'bg-accent-soft text-accent')
                : clsx('justify-end', dx < -SWIPE ? 'bg-surface-3 text-ink' : 'bg-surface-2 text-muted'),
            )}
          >
            {dx > 0 ? (done ? 'Reopen' : 'Complete') : 'Schedule'}
          </div>
        )}
        <div
          role="button"
          tabIndex={0}
          data-task-id={task.id}
          onClick={() => {
            if (!swiped.current) onOpen(task.id)
            swiped.current = false
          }}
          onKeyDown={(e) => e.key === 'Enter' && onOpen(task.id)}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerEnd}
          onPointerCancel={onPointerEnd}
          style={{
            transform: dx ? `translateX(${dx}px)` : undefined,
            touchAction: 'pan-y',
          }}
          className={clsx(
            'relative flex min-h-[60px] cursor-pointer items-stretch gap-1 rounded-2xl border outline-none select-none md:min-h-14 md:rounded-xl',
            'shadow-press active:scale-[0.985]',
            !dragging && 'transition-[transform,background-color,border-color] duration-200',
            selected
              ? 'border-accent bg-accent-soft'
              : 'border-line bg-surface hover:bg-surface-2',
            'focus-visible:border-accent',
            isCursor && '!border-accent !bg-accent-soft',
          )}
        >
          <button
            aria-label={done ? 'Mark not done' : 'Complete'}
            onClick={(e) => {
              e.stopPropagation()
              toggleDone()
            }}
            className={clsx(
              'group/check flex shrink-0 justify-center',
              compact ? 'w-7 items-start pt-[10px] pl-0.5' : 'ml-1 w-11 items-center md:ml-0 md:w-9',
            )}
          >
            <span
              className={clsx(
                'relative flex items-center justify-center rounded-full',
                compact ? 'size-4' : 'size-[22px] md:size-[18px]',
                done
                  ? 'bg-accent text-on-accent'
                  : clsx('border-2 transition-colors group-hover/check:bg-surface-2 md:border-[1.75px]', PRIORITY_RING[task.priority]),
              )}
              style={completing ? { animation: 'cos-pop .35s cubic-bezier(.3,1.4,.5,1)' } : undefined}
            >
              {done && <IconCheck size={compact ? 11 : 13} strokeWidth={3.2} />}
              {completing && (
                <span
                  className="absolute inset-0 rounded-full ring-2 ring-accent"
                  style={{ animation: 'cos-burst .5s ease-out forwards' }}
                />
              )}
            </span>
          </button>
          <div className={clsx('flex min-w-0 flex-1 flex-col justify-center', compact ? 'py-2 pr-2.5' : 'py-2.5 pr-4')}>
            <div
              title={task.title || undefined}
              className={clsx(
                '[overflow-wrap:anywhere]',
                compact && 'line-clamp-2',
                'text-[15px] leading-snug font-medium tracking-[-0.01em] transition-colors duration-300 md:text-card md:font-normal',
                done ? 'text-dim line-through decoration-line-strong' : 'text-ink',
              )}
            >
              {task.title || <span className="text-dim">Untitled</span>}
            </div>
            <Meta compact={compact}>
              {task.priority === 'high' && !done && <span className="font-semibold text-prio-high">High</span>}
              {task.blocked && (
                <span className="flex items-center gap-1 font-medium text-blocked" title={task.blocked_reason ?? ''}>
                  <IconBlock size={11} />
                  Blocked
                </span>
              )}
              {task.type === 'shopping_trip' && store && (
                <span className="flex items-center gap-1 text-accent">
                  <IconCart size={11} />
                  {store.name} · {storeRemaining.get(store.id) ?? 0} items
                </span>
              )}
              {!hideArea && area && (
                <span className="flex items-center gap-1">
                  <span className="size-1.5 rounded-full" style={{ background: area.color }} />
                  {area.name}
                </span>
              )}
              {!hideProject && project && <span className="truncate">{project.name}</span>}
              {task.scheduled_for && !hideDate && (
                <span
                  className={clsx(
                    'flex items-center gap-1',
                    !done && task.scheduled_for < today() && 'text-prio-med',
                  )}
                >
                  <IconCalendar size={11} />
                  {friendlyDate(task.scheduled_for)}
                </span>
              )}
              {task.recurrence_rule && (
                <span className="flex items-center gap-1 text-accent-2" title={describeRepeat(parseRule(task.recurrence_rule), task.recurrence_mode)}>
                  <IconRepeat size={11} />
                  {describeRepeat(parseRule(task.recurrence_rule), task.recurrence_mode, true)}
                </span>
              )}
              {task.due_date && (
                <span className={clsx('flex items-center gap-1', overdueDue && 'font-medium text-prio-high')}>
                  <IconFlag size={11} />
                  Due {friendlyDate(task.due_date)}
                </span>
              )}
              {person && (
                <span className="text-muted">
                  {task.follow_up_direction === 'waiting_on' ? '⏳ Waiting on ' : '→ I owe '}
                  {person.name}
                </span>
              )}
              {sub && (
                <span>
                  {sub[0]}/{sub[1]}
                </span>
              )}
            </Meta>
          </div>
        </div>
      </div>
      {scheduling && (
        <ScheduleMenu
          title={task.title}
          current={task.scheduled_for}
          onPick={(d) => scheduleTask(task, d)}
          onClose={() => setScheduling(false)}
        />
      )}
    </>
  )
})

function Meta({ children, compact }: { children: React.ReactNode; compact?: boolean }) {
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean)
  if (!items.length) return null
  return <div
      className={clsx(
        'mt-1 flex min-w-0 flex-wrap items-center gap-y-0.5 text-[12px] text-muted md:mt-0.5 md:text-meta',
        // Each chip stays on one line; in narrow columns a chip that doesn't fit is clipped, not wrapped mid-word.
        '[&>*]:max-w-full [&>*]:overflow-hidden [&>*]:whitespace-nowrap',
        compact ? 'gap-x-2' : 'gap-x-3',
      )}
    >{children}</div>
}
