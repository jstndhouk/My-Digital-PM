/*
  Calendar events for the dashboard, from /api/calendar (which reads the iCloud links
  saved in Settings). Today plus the next 7 days, refreshed every 15 minutes and kept
  in the saved cache so the screen shows the last copy offline.
*/
import { useQuery } from '@tanstack/react-query'
import { addDays, format, startOfDay } from 'date-fns'
import { supabase } from '@/lib/supabase'
import type { CalEvent } from '@/lib/ics'

export type { CalEvent }

export interface CalendarResult {
  calendars: { url: string; name: string; ok: boolean; message?: string }[]
  events: CalEvent[]
}

const FIFTEEN_MIN = 15 * 60_000

async function fetchCalendar(day: string): Promise<CalendarResult> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Not signed in')
  const start = startOfDay(new Date(`${day}T00:00:00`))
  const q = new URLSearchParams({
    from: start.toISOString(),
    to: addDays(start, 8).toISOString(),
    fromDay: day,
    toDay: format(addDays(start, 7), 'yyyy-MM-dd'),
  })
  const res = await fetch(`/api/calendar?${q}`, { headers: { authorization: `Bearer ${token}` } })
  if (!(res.headers.get('content-type') ?? '').includes('json')) throw new Error('Calendar service not reachable')
  const body = (await res.json().catch(() => ({}))) as Partial<CalendarResult> & { message?: string }
  if (!res.ok) throw new Error(body.message ?? `Calendar unavailable (${res.status})`)
  return { calendars: body.calendars ?? [], events: body.events ?? [] }
}

export function useCalendar(day: string) {
  return useQuery({
    queryKey: ['calendar', day],
    queryFn: () => fetchCalendar(day),
    staleTime: FIFTEEN_MIN,
    refetchInterval: FIFTEEN_MIN,
  })
}

/** Start/end as Dates (all-day events run midnight to midnight, local). */
export function times(e: CalEvent): { start: Date; end: Date } {
  if (e.allDay) return { start: new Date(`${e.start}T00:00:00`), end: new Date(`${e.end}T00:00:00`) }
  return { start: new Date(e.start), end: new Date(e.end) }
}

/** Events on a given local day: all-day ones, and timed ones that overlap it. */
export function eventsOn(events: CalEvent[], day: Date): { allDay: CalEvent[]; timed: CalEvent[] } {
  const s = startOfDay(day)
  const e = addDays(s, 1)
  const key = format(s, 'yyyy-MM-dd')
  return {
    allDay: events.filter((x) => x.allDay && x.start <= key && x.end > key),
    timed: events.filter((x) => {
      if (x.allDay) return false
      const t = times(x)
      return t.end > s && t.start < e
    }),
  }
}

/** What's on now, or the next thing later today. */
export function nextUp(timed: CalEvent[], now: Date): { event: CalEvent; now: boolean } | null {
  const current = timed.find((x) => {
    const t = times(x)
    return t.start <= now && t.end > now
  })
  if (current) return { event: current, now: true }
  const next = timed.find((x) => times(x).start > now)
  return next ? { event: next, now: false } : null
}

export function clock(d: Date): string {
  return format(d, d.getMinutes() ? 'h:mm a' : 'h a').toLowerCase()
}

export function until(from: Date, to: Date): string {
  const m = Math.max(1, Math.round((to.getTime() - from.getTime()) / 60_000))
  if (m < 60) return `${m} min`
  const h = Math.floor(m / 60)
  const r = m % 60
  return r ? `${h} h ${r} min` : `${h} h`
}
