// Which week a review belongs to. A review is done on a Sunday and plans the Mon–Sun after.
// Started early (Thu–Sat) it counts for the coming Sunday; late (Mon–Wed), for the one just gone.
import { addDays, getDay, subDays } from 'date-fns'
import type { ISODate } from '@/data/types'
import { parseDate, toISODate } from '@/lib/dates'

export function reviewWeekOf(d: Date): ISODate {
  const dow = getDay(d) // 0 = Sunday
  if (dow === 0) return toISODate(d)
  return dow <= 3 ? toISODate(subDays(d, dow)) : toISODate(addDays(d, 7 - dow))
}

/** The 7 days the review plans: Monday to Sunday after `weekOf`. */
export function plannedDays(weekOf: ISODate): ISODate[] {
  const sun = parseDate(weekOf)
  return Array.from({ length: 7 }, (_, i) => toISODate(addDays(sun, i + 1)))
}

/** The 7 days the review looks back on: Monday to Sunday ending on `weekOf`. */
export function pastDays(weekOf: ISODate): { from: ISODate; to: ISODate } {
  const sun = parseDate(weekOf)
  return { from: toISODate(subDays(sun, 6)), to: weekOf }
}
