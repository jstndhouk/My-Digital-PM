import { addDays, format, isValid, nextSaturday, nextMonday, parseISO, differenceInCalendarDays } from 'date-fns'
import type { ISODate } from '@/data/types'

export const toISODate = (d: Date): ISODate => format(d, 'yyyy-MM-dd')
export const today = (): ISODate => toISODate(new Date())
export const tomorrow = (): ISODate => toISODate(addDays(new Date(), 1))
export const thisWeekend = (): ISODate => {
  const d = new Date()
  return toISODate(d.getDay() === 6 ? d : nextSaturday(d))
}
export const nextWeek = (): ISODate => toISODate(nextMonday(new Date()))

export function parseDate(s: ISODate): Date {
  return parseISO(s)
}

/** "Today", "Tomorrow", "Yesterday", "Fri", "Dec 4" */
export function friendlyDate(s: ISODate | null | undefined): string {
  if (!s) return ''
  const d = parseISO(s)
  if (!isValid(d)) return ''
  const diff = differenceInCalendarDays(d, new Date())
  if (diff === 0) return 'Today'
  if (diff === 1) return 'Tomorrow'
  if (diff === -1) return 'Yesterday'
  if (diff > 1 && diff < 7) return format(d, 'EEE')
  return format(d, 'MMM d')
}

export const isPast = (s: ISODate | null | undefined) => Boolean(s && s < today())
