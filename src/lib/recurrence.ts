/*
  Recurring tasks (SPEC §5.3). Pure date logic, shared by the app and the capture API.

  Stored in tasks.recurrence_rule as a small RRULE-like string:
    FREQ=WEEKLY;INTERVAL=1;BYDAY=1,4     every Monday and Thursday
    FREQ=MONTHLY;INTERVAL=1;BYMONTHDAY=1 the 1st of each month
    FREQ=DAILY;INTERVAL=3                every 3 days
  and tasks.recurrence_mode:
    'fixed'            next date follows the calendar (every Monday)
    'after_completion' next date counts from the day you finish (2 weeks after done)
*/
import { addDays, addMonths, addWeeks, addYears, format, getDaysInMonth, parseISO, startOfWeek } from 'date-fns'

export type Freq = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
export type Mode = 'fixed' | 'after_completion'

export interface Rule {
  freq: Freq
  interval: number
  /** Weekdays 0 (Sun) – 6 (Sat), for WEEKLY */
  byDay?: number[]
  /** Day of month 1–31, for MONTHLY */
  byMonthDay?: number
}

const iso = (d: Date) => format(d, 'yyyy-MM-dd')
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// ───────────── storage ─────────────

export function formatRule(r: Rule): string {
  const parts = [`FREQ=${r.freq}`, `INTERVAL=${r.interval}`]
  if (r.byDay?.length) parts.push(`BYDAY=${[...r.byDay].sort().join(',')}`)
  if (r.byMonthDay) parts.push(`BYMONTHDAY=${r.byMonthDay}`)
  return parts.join(';')
}

export function parseRule(s: string | null | undefined): Rule | null {
  if (!s) return null
  const m = Object.fromEntries(s.split(';').map((p) => p.split('=') as [string, string]))
  const freq = m.FREQ as Freq
  if (!['DAILY', 'WEEKLY', 'MONTHLY', 'YEARLY'].includes(freq)) return null
  const r: Rule = { freq, interval: Math.max(1, Number(m.INTERVAL) || 1) }
  if (m.BYDAY) r.byDay = m.BYDAY.split(',').map(Number).filter((n) => n >= 0 && n <= 6)
  if (m.BYMONTHDAY) r.byMonthDay = Math.min(31, Math.max(1, Number(m.BYMONTHDAY)))
  return r
}

// ───────────── words ─────────────

function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd'], v = n % 100
  return n + (s[(v - 20) % 10] || s[v] || s[0])
}

/** "Every Monday", "Every 2 weeks", "Monthly on the 1st", "Every 3 days after done" */
export function describe(r: Rule | null, mode: Mode | null = 'fixed', short = false): string {
  if (!r) return ''
  const n = r.interval
  let out: string
  const unit = { DAILY: 'day', WEEKLY: 'week', MONTHLY: 'month', YEARLY: 'year' }[r.freq]
  if (r.freq === 'WEEKLY' && r.byDay?.length) {
    const days = r.byDay
    const isWeekdays = days.length === 5 && [1, 2, 3, 4, 5].every((d) => days.includes(d))
    const names = (short ? DAY_SHORT : DAY_NAMES)
    out = isWeekdays
      ? 'Every weekday'
      : `Every ${n > 1 ? `${n} weeks on ` : ''}${days.map((d) => names[d]).join(days.length > 2 ? ', ' : ' and ')}`
  } else if (r.freq === 'MONTHLY' && r.byMonthDay) {
    out = n > 1 ? `Every ${n} months on the ${ordinal(r.byMonthDay)}` : `Monthly on the ${ordinal(r.byMonthDay)}`
  } else if (n === 1) {
    out = { DAILY: 'Daily', WEEKLY: 'Weekly', MONTHLY: 'Monthly', YEARLY: 'Yearly' }[r.freq]
  } else {
    out = `Every ${n} ${unit}s`
  }
  return mode === 'after_completion' ? `${out} after done` : out
}

const WD: Record<string, number> = {
  sun: 0, sunday: 0, sundays: 0, mon: 1, monday: 1, mondays: 1, tue: 2, tues: 2, tuesday: 2, tuesdays: 2,
  wed: 3, weds: 3, wednesday: 3, wednesdays: 3, thu: 4, thur: 4, thurs: 4, thursday: 4, thursdays: 4,
  fri: 5, friday: 5, fridays: 5, sat: 6, saturday: 6, saturdays: 6,
}
const NUM: Record<string, number> = { other: 2, two: 2, three: 3, four: 4, five: 5, six: 6 }

/**
 * Read a repeat phrase (lowercase words), e.g.
 *   every day | daily | every weekday | every mon and thu | every 2 weeks | weekly
 *   monthly | every month on the 15th | every 1st | yearly | every 3 days after done
 */
export function readRepeat(words: string[]): { rule: Rule; mode: Mode } | null {
  let w = words.map((x) => x.replace(/[.,]$/, '')).filter((x) => x && x !== 'and' && x !== ',')
  let mode: Mode = 'fixed'
  const tail = w.slice(-2).join(' ')
  if (tail === 'after done' || tail === 'after completion' || tail === 'after completed') {
    mode = 'after_completion'
    w = w.slice(0, -2)
  }
  if (!w.length) return null
  const first = w[0]
  const simple: Record<string, Freq> = { daily: 'DAILY', weekly: 'WEEKLY', monthly: 'MONTHLY', yearly: 'YEARLY', annually: 'YEARLY' }
  let rest: string[]
  if (simple[first]) {
    const freq = simple[first]
    rest = w.slice(1)
    if (!rest.length) return { rule: { freq, interval: 1 }, mode }
    // "monthly on the 1st"
    if (freq === 'MONTHLY') {
      const d = monthDay(rest)
      if (d) return { rule: { freq, interval: 1, byMonthDay: d }, mode }
    }
    if (freq === 'WEEKLY') {
      const days = weekdays(rest)
      if (days) return { rule: { freq, interval: 1, byDay: days }, mode }
    }
    return null
  }
  if (first !== 'every') return null
  rest = w.slice(1)
  if (!rest.length) return null
  if (rest.length === 1 && rest[0] === 'weekday') return { rule: { freq: 'WEEKLY', interval: 1, byDay: [1, 2, 3, 4, 5] }, mode }

  // "every 1st" / "every 15th"
  const md = monthDay(rest)
  if (md && rest.length <= 2) return { rule: { freq: 'MONTHLY', interval: 1, byMonthDay: md }, mode }

  // "every mon and thu"
  const days = weekdays(rest)
  if (days) return { rule: { freq: 'WEEKLY', interval: 1, byDay: days }, mode }

  // "every [n] day(s)/week(s)/month(s)/year(s) [on …]"
  let n = 1
  if (/^\d+$/.test(rest[0])) n = Number(rest.shift())
  else if (NUM[rest[0]]) n = NUM[rest.shift()!]
  const unit = (rest.shift() ?? '').replace(/s$/, '')
  const freq = ({ day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' } as Record<string, Freq>)[unit]
  if (!freq || n < 1 || n > 365) return null
  const rule: Rule = { freq, interval: n }
  if (rest.length) {
    if (freq === 'WEEKLY') {
      const d = weekdays(rest)
      if (!d) return null
      rule.byDay = d
    } else if (freq === 'MONTHLY') {
      const d = monthDay(rest)
      if (!d) return null
      rule.byMonthDay = d
    } else return null
  }
  return { rule, mode }
}

function weekdays(words: string[]): number[] | null {
  const w = words[0] === 'on' ? words.slice(1) : words
  if (!w.length) return null
  const out: number[] = []
  for (const x of w) {
    if (!(x in WD)) return null
    if (!out.includes(WD[x])) out.push(WD[x])
  }
  return out.sort()
}

/** "1st", "the 15th", "on the 3rd" → day of month. Needs the ordinal suffix so "every 2 weeks" isn't misread. */
function monthDay(words: string[]): number | null {
  const w = words.filter((x) => x !== 'on' && x !== 'the')
  if (w.length !== 1) return null
  const m = w[0].match(/^(\d{1,2})(st|nd|rd|th)$/)
  if (!m) return null
  const d = Number(m[1])
  return d >= 1 && d <= 31 ? d : null
}

// ───────────── dates ─────────────

function matches(r: Rule, d: Date): boolean {
  if (r.freq === 'WEEKLY' && r.byDay?.length) return r.byDay.includes(d.getDay())
  if (r.freq === 'MONTHLY' && r.byMonthDay) return d.getDate() === Math.min(r.byMonthDay, getDaysInMonth(d))
  return true
}

/** First date on or after `from` that fits the rule's day constraints. */
export function firstOccurrence(r: Rule, from: string): string {
  let d = parseISO(from)
  for (let i = 0; i < 400 && !matches(r, d); i++) d = addDays(d, 1)
  return iso(d)
}

function step(r: Rule, d: Date, times = 1): Date {
  const n = r.interval * times
  switch (r.freq) {
    case 'DAILY': return addDays(d, n)
    case 'WEEKLY': return addWeeks(d, n)
    case 'MONTHLY': return addMonths(d, n)
    case 'YEARLY': return addYears(d, n)
  }
}

/**
 * The date of the next copy when a task is completed.
 * @param base  the task's scheduled date (or due date) if it had one
 * @param today the day it was completed
 */
export function nextOccurrence(r: Rule, mode: Mode, base: string | null, today: string): string {
  if (mode === 'after_completion') {
    const d = step(r, parseISO(today))
    return r.byDay?.length || r.byMonthDay ? firstOccurrence(r, iso(d)) : iso(d)
  }
  // Fixed: the next calendar slot after the later of the old date and today.
  const start = base && base > today ? base : today
  if (r.freq === 'WEEKLY' && r.byDay?.length) {
    // Specific weekdays: the next listed day after `start`, in a week that's a multiple
    // of the interval away from the original week ("every 2 weeks on Mon").
    const anchorWeek = startOfWeek(parseISO(base ?? today)).getTime()
    let d = addDays(parseISO(start), 1)
    for (let i = 0; i < 7 * (r.interval + 1); i++, d = addDays(d, 1)) {
      if (!r.byDay.includes(d.getDay())) continue
      const weeks = Math.round((startOfWeek(d).getTime() - anchorWeek) / (7 * 864e5))
      if (weeks % r.interval === 0) return iso(d)
    }
    return iso(d)
  }
  // Simple intervals: step from the original date until we're past `start`.
  let d = parseISO(base ?? today)
  let guard = 0
  do {
    d = step(r, d)
    if (r.freq === 'MONTHLY' && r.byMonthDay) d.setDate(Math.min(r.byMonthDay, getDaysInMonth(d)))
  } while (iso(d) <= start && guard++ < 1000)
  return iso(d)
}
