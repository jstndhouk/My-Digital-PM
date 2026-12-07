/*
  Reads a calendar file (.ics, like an iCloud public calendar link) and lists the events
  that touch a time window, with repeating events expanded and moved/cancelled
  occurrences handled. Pure (no network), so the server function and tests share it.
*/
import ICAL from 'ical.js'

export interface CalEvent {
  id: string // uid + start, stable across fetches
  title: string
  start: string // ISO instant for timed events; 'yyyy-MM-dd' for all-day
  end: string
  allDay: boolean
  location?: string
  calendar: string
}

// Repeats are walked from their first date, so a daily event started years ago needs
// thousands of steps; this only stops runaway rules.
const MAX_REPEATS = 40_000

function dateOnly(t: ICAL.Time): string {
  return `${t.year}-${String(t.month).padStart(2, '0')}-${String(t.day).padStart(2, '0')}`
}

export interface Window {
  from: Date
  to: Date
  /** The same window as local calendar days ('yyyy-MM-dd', inclusive), for all-day events. */
  fromDay: string
  toDay: string
}

export function parseIcs(text: string, { from, to, fromDay, toDay }: Window, fallbackName = 'Calendar'): { name: string; events: CalEvent[] } {
  const root = new ICAL.Component(ICAL.parse(text))
  const name = (root.getFirstPropertyValue('x-wr-calname') as string | null) || fallbackName

  // Teach ical.js the time zones this file uses, so times convert correctly.
  for (const tz of root.getAllSubcomponents('vtimezone')) {
    try {
      ICAL.TimezoneService.register(tz)
    } catch {
      /* already known */
    }
  }

  const vevents = root.getAllSubcomponents('vevent')
  const masters = new Map<string, ICAL.Event>()
  const exceptions: ICAL.Event[] = []
  for (const c of vevents) {
    const e = new ICAL.Event(c)
    if (c.hasProperty('recurrence-id')) exceptions.push(e)
    else masters.set(e.uid, e)
  }
  for (const ex of exceptions) {
    const m = masters.get(ex.uid)
    if (m) m.relateException(ex)
    else masters.set(`${ex.uid}#${ex.recurrenceId}`, ex) // orphaned override: show as a one-off
  }

  const fromMs = from.getTime()
  const toMs = to.getTime()
  const out: CalEvent[] = []

  const add = (ev: ICAL.Event, s: ICAL.Time, e: ICAL.Time) => {
    const status = (ev.component.getFirstPropertyValue('status') as string | null)?.toUpperCase()
    if (status === 'CANCELLED') return
    const allDay = s.isDate
    if (allDay) {
      const sd = dateOnly(s)
      const ed = dateOnly(e) // exclusive end day
      if (ed <= fromDay || sd > toDay) return
      out.push({ id: `${ev.uid}@${sd}`, title: ev.summary || 'Busy', start: sd, end: ed, allDay, location: ev.location || undefined, calendar: name })
    } else {
      const sm = s.toJSDate().getTime()
      const em = e.toJSDate().getTime()
      if (em <= fromMs || sm >= toMs) return
      out.push({
        id: `${ev.uid}@${sm}`,
        title: ev.summary || 'Busy',
        start: new Date(sm).toISOString(),
        end: new Date(em).toISOString(),
        allDay,
        location: ev.location || undefined,
        calendar: name,
      })
    }
  }

  for (const ev of masters.values()) {
    if (!ev.startDate) continue
    if (!ev.isRecurring()) {
      add(ev, ev.startDate, ev.endDate ?? ev.startDate)
      continue
    }
    const it = ev.iterator()
    let next: ICAL.Time | null
    let n = 0
    while ((next = it.next()) && n++ < MAX_REPEATS) {
      if (next.toJSDate().getTime() >= toMs + 24 * 3600 * 1000) break
      const d = ev.getOccurrenceDetails(next)
      add(d.item, d.startDate, d.endDate)
    }
  }

  out.sort((a, b) => (a.allDay === b.allDay ? a.start.localeCompare(b.start) : a.allDay ? -1 : 1))
  return { name, events: out }
}
