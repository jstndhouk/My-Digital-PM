// Weigh-in maths (roadmap 5.3). Daily scale readings swing with water and meals, so the
// app leans on a 7-day average rather than any single day.
import { addDays, format } from 'date-fns'
import type { BodyStat, ISODate } from '@/data/types'
import { parseDate } from '@/lib/dates'

/** One reading per day: the latest saved wins. Rows must be sorted oldest first. */
export function byDay(rows: BodyStat[]): Map<ISODate, BodyStat> {
  const out = new Map<ISODate, BodyStat>()
  for (const r of rows) out.set(r.date, r)
  return out
}

const shift = (d: ISODate, n: number) => format(addDays(parseDate(d), n), 'yyyy-MM-dd')

/** Average weight over the 7 days ending on `end` (days without a reading are skipped). */
export function avg7(days: Map<ISODate, BodyStat>, end: ISODate): { avg: number; n: number } | null {
  const ws: number[] = []
  for (let i = 0; i < 7; i++) {
    const w = days.get(shift(end, -i))?.weight
    if (w != null) ws.push(w)
  }
  return ws.length ? { avg: ws.reduce((a, b) => a + b, 0) / ws.length, n: ws.length } : null
}

/** This week's 7-day average and how it compares with the 7 days before. */
export function weightTrend(rows: BodyStat[], end: ISODate) {
  const days = byDay(rows)
  const now = avg7(days, end)
  const before = avg7(days, shift(end, -7))
  return { avg: now?.avg ?? null, n: now?.n ?? 0, change: now && before ? now.avg - before.avg : null }
}

export const lb = (n: number) => n.toFixed(1)
