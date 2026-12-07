// The calendar in a sentence, under the date: "Next: Dentist at 3:30 pm · in 1 h 33 min".
import type { CalendarResult } from './calendar'
import { clock, eventsOn, nextUp, times, until } from './calendar'

export function NextUp({ data, now }: { data: CalendarResult | undefined; now: Date }) {
  if (!data || data.calendars.length === 0) return null
  const { allDay, timed } = eventsOn(data.events, now)
  const up = nextUp(timed, now)

  return (
    <div className="mt-[calc(1.4vh*var(--fit,1))] space-y-1">
      {up ? (
        <div className="flex items-baseline gap-2.5 text-[length:calc(clamp(18px,2vw,26px)*var(--fit,1))]">
          <span className="text-[0.62em] font-semibold tracking-[0.14em] text-accent uppercase">{up.now ? 'Now' : 'Next'}</span>
          <span className="min-w-0 truncate font-medium text-ink">{up.event.title}</span>
          <span className="shrink-0 text-muted tabular-nums">
            {up.now
              ? `until ${clock(times(up.event).end)}`
              : `${clock(times(up.event).start)} · in ${until(now, times(up.event).start)}`}
          </span>
        </div>
      ) : (
        <div className="text-[length:calc(clamp(16px,1.7vw,22px)*var(--fit,1))] text-dim">
          {timed.length ? 'Nothing else on the calendar today' : 'Nothing on the calendar today'}
        </div>
      )}
      {allDay.length > 0 && (
        <div className="truncate text-[length:calc(clamp(15px,1.5vw,19px)*var(--fit,1))] text-muted">
          <span className="text-dim">All day:</span> {allDay.map((e) => e.title).join(' · ')}
        </div>
      )}
    </div>
  )
}
