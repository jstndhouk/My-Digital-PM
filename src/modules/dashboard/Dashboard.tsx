/*
  The kitchen dashboard (iPad, landscape, always dark). Read from across the room;
  tap a task's ring to finish it. Keeps the screen on, goes near-black from 10 pm to
  5 am (tap to peek), reloads itself nightly and keeps showing saved data offline.
*/
import { addDays, format } from 'date-fns'
import clsx from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { setTaskDone, useTasks, useWorkoutDays } from '@/data/api'
import type { Task } from '@/data/types'
import { PRIORITY_RING } from '@/components/TaskCard'
import { IconCheck, IconCloudOff, IconX } from '@/components/icons'
import { parseDate, toISODate } from '@/lib/dates'
import { forceDark } from '@/lib/theme'
import { FlexBudget } from './FlexBudget'
import { Timeline } from './Timeline'
import { useCalendar, type CalEvent } from './calendar'
import { isNight, useDailyReload, useFitHeight, useOnline, useWakeLock } from './kitchen'
import { MealsToday } from './MealsToday'
import { NextUp } from './NextUp'
import { Night } from './Night'
import { quoteFor } from './quotes'
import { useNow } from './useNow'
import { RainTip, useDashboardWeather, WeatherNow } from './WeatherNow'

const PRIO = ['high', 'med', 'low', 'none']
const byPrio = (a: Task, b: Task) => PRIO.indexOf(a.priority) - PRIO.indexOf(b.priority) || a.sort_order - b.sort_order

export default function Dashboard() {
  const now = useNow()
  const tasks = useTasks()
  const weather = useDashboardWeather()
  useEffect(() => forceDark(), [])

  const t = toISODate(now)
  const calendarQuery = useCalendar(t)
  const workouts = useWorkoutDays()
  // Timed workouts (not yet done) join the calendar: a block on the timeline and the Next line.
  const calendar = useMemo(() => {
    const data = calendarQuery.data
    const extra: CalEvent[] = workouts
      .filter((w) => w.start_time && !w.done_at && w.date >= t)
      .map((w) => {
        const start = new Date(`${w.date}T${w.start_time}:00`)
        return {
          id: `workout-${w.id}`,
          title: w.name,
          start: start.toISOString(),
          end: new Date(start.getTime() + (w.minutes || 60) * 60_000).toISOString(),
          allDay: false,
          calendar: 'Workouts',
        }
      })
    if (!extra.length) return { data }
    const events = [...(data?.events ?? []), ...extra].sort((a, b) =>
      a.allDay === b.allDay ? a.start.localeCompare(b.start) : a.allDay ? -1 : 1,
    )
    return { data: { calendars: [...(data?.calendars ?? []), { url: 'workouts', name: 'Workouts', ok: true }], events } }
  }, [calendarQuery.data, workouts, t])
  const quote = useMemo(() => quoteFor(parseDate(t)), [t])
  const online = useOnline()
  const [peek, setPeek] = useState(false)
  useWakeLock()
  useDailyReload(now)
  // Busy days (Next line, meals, rain, budget, a long quote) shrink the clock and quote to fit.
  const left = useRef<HTMLElement>(null)
  useFitHeight(left, 0.7)
  useEffect(() => {
    if (!peek) return
    const id = setTimeout(() => setPeek(false), 60_000)
    return () => clearTimeout(id)
  }, [peek])
  const weekEnd = toISODate(addDays(now, 7))

  const { top, more, overdue, inbox, followUps, week } = useMemo(() => {
    const open = tasks.filter((x) => x.status !== 'done' && !x.parent_id)
    const isFollow = (x: Task) => Boolean(x.person_id)
    const isOverdue = (x: Task) => Boolean((x.scheduled_for && x.scheduled_for < t) || (x.due_date && x.due_date < t))
    const isToday = (x: Task) => x.scheduled_for === t || x.due_date === t
    const day = open.filter((x) => !isFollow(x) && (isOverdue(x) || isToday(x))).sort(byPrio)
    const when = (x: Task) =>
      [x.scheduled_for, x.due_date].filter((d): d is string => Boolean(d && d > t && d <= weekEnd)).sort()[0]
    const week = open
      .filter((x) => !isToday(x) && !isOverdue(x) && when(x))
      .sort((a, b) => when(a).localeCompare(when(b)) || byPrio(a, b))
      .slice(0, 4)
    return {
      top: day.slice(0, 3),
      more: Math.max(0, day.length - 3),
      overdue: open.filter(isOverdue).length,
      inbox: tasks.filter((x) => x.status === 'inbox').length,
      followUps: open.filter((x) => isFollow(x) && (isOverdue(x) || isToday(x))).length,
      week: week.map((x) => ({ task: x, date: when(x) })),
    }
  }, [tasks, t, weekEnd])

  return (
    <>
      {isNight(now) && !peek && (
        <Night now={now} calendar={calendar.data} weather={weather.weather} onPeek={() => setPeek(true)} />
      )}
      <div className="relative flex h-dvh flex-col overflow-hidden px-[3.2vw] pt-[max(3.5vh,env(safe-area-inset-top))] pb-[max(2.5vh,env(safe-area-inset-bottom))] select-none">
        <Link
          to="/"
          aria-label="Close dashboard"
          className="absolute top-[max(1.5vh,env(safe-area-inset-top))] right-[1.5vw] z-10 flex size-11 items-center justify-center rounded-full text-dim/60 hover:text-ink"
        >
          <IconX size={20} />
        </Link>
        {!online && (
          <div className="absolute top-[max(1.5vh,env(safe-area-inset-top))] right-[calc(1.5vw+52px)] z-10 flex h-11 items-center gap-1.5 text-[clamp(12px,1.1vw,14px)] text-dim">
            <IconCloudOff size={16} />
            Offline · showing saved info
          </div>
        )}

        <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_minmax(260px,29%)] gap-[3vw]">
          {/* Left: time, weather, the day in a sentence, the quote */}
          <section ref={left} className="rise flex min-h-0 min-w-0 flex-col overflow-hidden">
            <div className="flex items-end gap-[2.4vw]">
              <div className="text-[length:calc(clamp(84px,11.5vw,168px)*var(--fit,1))] leading-[0.8] font-semibold tracking-[-0.055em] tabular-nums">
                {format(now, 'h:mm')}
              </div>
              <WeatherNow state={weather} />
            </div>
            <div className="mt-[calc(2.6vh*var(--fit,1))] text-[length:calc(clamp(18px,2vw,26px)*var(--fit,1))] text-muted">{format(now, 'EEEE, MMMM d')}</div>
            <NextUp data={calendar.data} now={now} />
            <MealsToday now={now} />
            <RainTip weather={weather.weather} now={now} />
            <FlexBudget now={now} />

            <figure className="mt-auto max-w-[44ch] pt-[calc(24px*var(--fit,1))]">
              <blockquote className="font-serif text-[length:calc(clamp(20px,2.3vw,30px)*var(--fit,1))] leading-[1.3] text-ink/85 italic">
                “{quote.text}”
              </blockquote>
              <figcaption className="mt-2 text-[clamp(14px,1.3vw,17px)] text-dim">— {quote.by}</figcaption>
            </figure>
          </section>

          {/* Right: what needs doing */}
          <section className="rise flex min-w-0 flex-col border-l border-line pl-[2.4vw]" style={{ animationDelay: '60ms' }}>
            <Label>Top 3</Label>
            {top.length === 0 ? (
              <p className="mt-3 text-[clamp(17px,1.7vw,21px)] text-muted">Nothing due today. Enjoy the coffee.</p>
            ) : (
              <ul className="mt-1">
                {top.map((task) => (
                  <TopTask key={task.id} task={task} />
                ))}
              </ul>
            )}
            {more > 0 && <div className="mt-1 text-[clamp(14px,1.3vw,16px)] text-dim">+{more} more today</div>}

            <div className="mt-4 flex flex-wrap gap-2">
              {overdue > 0 && <Pill className="text-prio-high">{overdue} overdue</Pill>}
              <Pill>{inbox} in Inbox</Pill>
              {followUps > 0 && (
                <Pill>
                  {followUps} follow-up{followUps === 1 ? '' : 's'}
                </Pill>
              )}
            </div>

            <div className="mt-auto pt-5">
              <Label>This week</Label>
              {week.length === 0 ? (
                <p className="mt-2 text-[clamp(15px,1.4vw,18px)] text-dim">Nothing due in the next 7 days</p>
              ) : (
                <ul className="mt-2 space-y-1.5">
                  {week.map(({ task, date }) => (
                    <li key={task.id} className="flex gap-3 text-[clamp(15px,1.45vw,19px)]">
                      <span className="w-10 shrink-0 text-dim">{format(parseDate(date), 'EEE')}</span>
                      <span className="truncate text-muted">{task.title}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </div>

        <Timeline now={now} weather={weather.weather} events={calendar.data?.events} className="mt-[3vh] h-[30vh] shrink-0" />
      </div>
    </>
  )
}

function TopTask({ task }: { task: Task }) {
  const [done, setDone] = useState(false)
  return (
    <li className={clsx('flex items-center gap-3.5 py-[1.1vh] transition-all duration-300', done && 'translate-x-2 opacity-0')}>
      <button
        aria-label={`Complete ${task.title}`}
        onClick={() => {
          setDone(true)
          setTimeout(() => setTaskDone(task, true), 420)
        }}
        className="-m-2.5 flex size-12 shrink-0 items-center justify-center"
      >
        <span
          className={clsx(
            'flex size-7 items-center justify-center rounded-full border-[2.5px]',
            done ? 'border-accent bg-accent text-on-accent' : PRIORITY_RING[task.priority],
          )}
          style={done ? { animation: 'cos-pop .35s cubic-bezier(.3,1.4,.5,1)' } : undefined}
        >
          {done && <IconCheck size={15} strokeWidth={3.2} />}
        </span>
      </button>
      <span className="min-w-0 truncate text-[clamp(18px,1.8vw,23px)] font-medium tracking-[-0.01em]">{task.title}</span>
    </li>
  )
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="text-[clamp(12px,1.1vw,14px)] font-semibold tracking-[0.14em] text-dim uppercase">{children}</div>
}

function Pill({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={clsx('rounded-full bg-surface-2 px-3.5 py-1.5 text-[clamp(14px,1.3vw,16px)] text-muted', className)}>
      {children}
    </span>
  )
}
