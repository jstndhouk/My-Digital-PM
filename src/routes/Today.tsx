import { format } from 'date-fns'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useTasks } from '@/data/api'
import type { Task } from '@/data/types'
import { ProgressRing } from '@/components/ProgressRing'
import { TaskList } from '@/components/TaskList'
import { IconCheck, IconChevronRight } from '@/components/icons'
import { Page } from '@/components/ui'
import { today } from '@/lib/dates'
import { ReviewNudge } from '@/modules/review/Nudge'
import { TodayWorkout } from '@/modules/workouts/TodayWorkout'
import { TodayMeals } from '@/modules/meals/TodayMeals'
import { WeighIn } from '@/modules/body/WeighIn'


const PRIO = ['high', 'med', 'low', 'none']
const byPrio = (a: Task, b: Task) => PRIO.indexOf(a.priority) - PRIO.indexOf(b.priority) || a.sort_order - b.sort_order

function greeting(d: Date) {
  const h = d.getHours()
  return h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export default function Today() {
  const tasks = useTasks()
  const [showDone, setShowDone] = useState(false)
  const t = today()
  const now = new Date()

  const { overdue, todays, followUps, inProgress, doneToday, inbox } = useMemo(() => {
    const open = tasks.filter((x) => x.status !== 'done')
    const isFollow = (x: Task) => Boolean(x.person_id)
    const isOverdue = (x: Task) => Boolean((x.scheduled_for && x.scheduled_for < t) || (x.due_date && x.due_date < t))
    const isToday = (x: Task) => x.scheduled_for === t || x.due_date === t
    const overdue = open.filter((x) => !isFollow(x) && isOverdue(x)).sort(byPrio)
    const todays = open.filter((x) => !isFollow(x) && !isOverdue(x) && isToday(x)).sort(byPrio)
    const followUps = open.filter((x) => isFollow(x) && (isOverdue(x) || isToday(x))).sort(byPrio)
    const shown = new Set([...overdue, ...todays, ...followUps].map((x) => x.id))
    const inProgress = open.filter((x) => x.status === 'in_progress' && !shown.has(x.id)).sort(byPrio)
    const doneToday = tasks.filter((x) => x.status === 'done' && x.completed_at && x.completed_at.slice(0, 10) >= t)
    const inbox = tasks.filter((x) => x.status === 'inbox').length
    return { overdue, todays, followUps, inProgress, doneToday, inbox }
  }, [tasks, t])

  const left = overdue.length + todays.length + followUps.length
  const total = left + doneToday.length
  const nothing = !left && !inProgress.length

  return (
    <Page>
      {/* Hero */}
      <header className="rise pt-4 pb-2 md:pt-0">
        <div className="text-[13px] font-medium text-muted">{greeting(now)}</div>
        <div className="mt-1 flex items-center gap-4">
          <div className="min-w-0 flex-1">
            <h1 className="text-[38px] leading-[1.02] font-semibold tracking-[-0.035em] md:text-3xl">
              {format(now, 'EEEE')}
            </h1>
            <div className="text-accent text-[22px] leading-tight font-semibold tracking-[-0.02em] md:text-lg">
              {format(now, 'MMMM d')}
            </div>
          </div>
          <ProgressRing done={doneToday.length} total={total} />
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {overdue.length > 0 && <Chip tone="rose">{overdue.length} overdue</Chip>}
          {left > 0 && <Chip tone="teal">{left} left today</Chip>}
          {followUps.length > 0 && <Chip tone="violet">{followUps.length} follow-up{followUps.length > 1 ? 's' : ''}</Chip>}
          {inbox > 0 && (
            <Link to="/inbox">
              <Chip tone="plain">
                {inbox} in Inbox <IconChevronRight size={12} />
              </Chip>
            </Link>
          )}
          {total > 0 && !left && <Chip tone="teal">All done · nice work</Chip>}
        </div>
      </header>
      <ReviewNudge />
      <TodayWorkout />
      <TodayMeals />
      <WeighIn />

      {nothing && (
        <div className="rise mt-10 flex flex-col items-center text-center" style={{ animationDelay: '80ms' }}>
          <div className="bg-accent flex size-16 items-center justify-center rounded-[22px] text-on-accent">
            <IconCheck size={30} strokeWidth={2.6} />
          </div>
          <div className="mt-4 text-lg font-semibold">Clear deck</div>
          <p className="mt-1 max-w-64 text-muted">
            Nothing scheduled. Tap <b className="text-accent">+</b> to add something, or swipe left on any task to plan it.
          </p>
        </div>
      )}

      <div className="rise" style={{ animationDelay: '60ms' }}>
        <TaskList title="Overdue" tasks={overdue} />
        <TaskList title="Today" tasks={todays} />
        <TaskList title="Follow-ups" tasks={followUps} />
        <TaskList title="In progress" tasks={inProgress} />
      </div>
      {doneToday.length > 0 && (
        <div className="mt-5">
          <button
            onClick={() => setShowDone(!showDone)}
            className="flex min-h-11 items-center gap-1.5 px-1 text-meta font-semibold tracking-[0.12em] text-dim uppercase md:min-h-7"
          >
            <span className={showDone ? 'rotate-90 transition-transform' : 'transition-transform'}>›</span> Done today ·{' '}
            {doneToday.length}
          </button>
          {showDone && <TaskList tasks={doneToday} />}
        </div>
      )}
    </Page>
  )
}

const TONES = {
  rose: 'bg-prio-high/12 text-prio-high ring-prio-high/25',
  teal: 'bg-accent/10 text-accent ring-accent/25',
  violet: 'bg-accent-2/15 text-accent-2 ring-accent-2/30',
  plain: 'bg-surface-2 text-muted ring-line',
}

function Chip({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <span className={`inline-flex h-7 items-center gap-1 rounded-full px-3 text-[12px] font-medium ring-1 ${TONES[tone]}`}>
      {children}
    </span>
  )
}
