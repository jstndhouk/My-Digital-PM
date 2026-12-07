import { differenceInCalendarDays, format } from 'date-fns'
import type { Trip } from '@/data/types'
import { parseDate, today } from '@/lib/dates'

/** "Mar 3 – 9", "Mar 30 – Apr 2", "Mar 3", or "" when no dates are set. */
export function tripRange(t: Pick<Trip, 'start_date' | 'end_date'>): string {
  const { start_date: s, end_date: e } = t
  if (!s && !e) return ''
  if (!s || !e || s === e) return format(parseDate((s ?? e)!), 'MMM d, yyyy')
  const a = parseDate(s)
  const b = parseDate(e)
  if (a.getFullYear() !== b.getFullYear()) return `${format(a, 'MMM d, yyyy')} – ${format(b, 'MMM d, yyyy')}`
  if (a.getMonth() === b.getMonth()) return `${format(a, 'MMM d')} – ${format(b, 'd, yyyy')}`
  return `${format(a, 'MMM d')} – ${format(b, 'MMM d, yyyy')}`
}

export type TripPhase = 'now' | 'upcoming' | 'past' | 'undated'

/** Where a trip sits relative to today. */
export function tripPhase(t: Pick<Trip, 'start_date' | 'end_date'>, on = today()): TripPhase {
  const s = t.start_date ?? t.end_date
  const e = t.end_date ?? t.start_date
  if (!s || !e) return 'undated'
  if (e < on) return 'past'
  if (s <= on) return 'now'
  return 'upcoming'
}

/** "Today", "Tomorrow", "In 12 days", or "" when it isn't upcoming. */
export function countdown(t: Pick<Trip, 'start_date' | 'end_date'>, on = today()): string {
  if (tripPhase(t, on) === 'now') return 'Happening now'
  if (tripPhase(t, on) !== 'upcoming') return ''
  const n = differenceInCalendarDays(parseDate(t.start_date!), parseDate(on))
  return n === 1 ? 'Tomorrow' : `In ${n} days`
}
