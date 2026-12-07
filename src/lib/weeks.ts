// Which Mon–Sun week to plan, shared by Meals and Workouts.
import { addDays, getDay, startOfWeek } from 'date-fns'
import type { ISODate } from '@/data/types'
import { parseDate, toISODate } from './dates'

/** Monday of the week to plan: this week, or next week on a Sunday (planning day). */
export function defaultMonday(now: Date): ISODate {
  const base = getDay(now) === 0 ? addDays(now, 1) : now
  return toISODate(startOfWeek(base, { weekStartsOn: 1 }))
}

export function weekDays(monday: ISODate): ISODate[] {
  const m = parseDate(monday)
  return Array.from({ length: 7 }, (_, i) => toISODate(addDays(m, i)))
}
