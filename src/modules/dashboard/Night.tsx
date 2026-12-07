/*
  Night mode (10 pm to 5 am): almost black, a dim clock, and the first thing on
  tomorrow's calendar. Tap anywhere to see the full dashboard for a minute.
*/
import { addDays, format } from 'date-fns'
import type { CalendarResult } from './calendar'
import { clock, eventsOn, times } from './calendar'
import { rainTip, type Weather } from './weather'

export function Night({ now, calendar, weather, onPeek }: { now: Date; calendar?: CalendarResult; weather?: Weather; onPeek: () => void }) {
  // Before midnight we look at tomorrow; after midnight, "tomorrow" is today.
  const day = now.getHours() >= 22 ? addDays(now, 1) : now
  const { allDay, timed } = calendar ? eventsOn(calendar.events, day) : { allDay: [], timed: [] }
  const first = timed.find((e) => times(e).start > now)
  const rain = weather ? rainTip(weather.hours, now) : ''

  return (
    <button
      onClick={onPeek}
      aria-label="Show the full dashboard"
      className="fixed inset-0 z-50 flex cursor-default flex-col items-center justify-center bg-canvas text-center select-none"
    >
      <div className="text-[clamp(96px,14vw,200px)] leading-none font-semibold tracking-[-0.055em] text-dim/45 tabular-nums">
        {format(now, 'h:mm')}
      </div>
      <div className="mt-[4vh] space-y-2 text-[clamp(16px,1.7vw,22px)] text-dim/60">
        <div className="text-[0.75em] font-semibold tracking-[0.14em] uppercase">
          {now.getHours() >= 22 ? 'Tomorrow' : 'This morning'} · {format(day, 'EEEE')}
        </div>
        {first ? (
          <div>
            First up: <span className="text-muted/70">{first.title}</span> at {clock(times(first).start)}
          </div>
        ) : calendar && calendar.calendars.length > 0 ? (
          <div>Nothing on the calendar</div>
        ) : null}
        {allDay.length > 0 && <div>All day: {allDay.map((e) => e.title).join(' · ')}</div>}
        {rain && <div>{rain}</div>}
      </div>
    </button>
  )
}
