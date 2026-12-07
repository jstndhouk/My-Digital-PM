/*
  Writes planned workouts as a calendar file (.ics) for Apple Calendar to subscribe to.
  No time = an all-day event; a time = a block of its length (an hour if unknown),
  in the user's time zone. Done workouts get a ✓. Pure; used by api/workouts.ics.ts.
*/
export interface FeedWorkout {
  id: string
  date: string // yyyy-MM-dd
  name: string
  kind: string
  minutes: number | null
  start_time: string | null // HH:MM
  done: boolean
  updated_at: string
}

const KIND: Record<string, string> = { run: 'Run', lift: 'Lift', yoga: 'Yoga', cycle: 'Cycle', walk: 'Walk', swim: 'Swim', sport: 'Sport', other: 'Workout' }

/** Escape text for an .ics value. */
export const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

/** Lines longer than 75 bytes are folded (continuation lines start with a space). */
export function fold(line: string): string {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const out: string[] = []
  let cur = ''
  let size = 0
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length
    if (size + n > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ''
      size = 0
    }
    cur += ch
    size += n
  }
  out.push(cur)
  return out.join('\r\n ')
}

const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`
const stamp = (iso: string) => {
  const d = new Date(iso)
  return `${ymd(d)}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`
}

export function workoutsIcs(workouts: FeedWorkout[], timezone: string, now = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Chief of Stuff//Workouts//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:Workouts',
    `X-WR-TIMEZONE:${timezone}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]
  for (const w of workouts) {
    const [y, m, d] = w.date.split('-').map(Number)
    const title = `${w.done ? '✓ ' : ''}${w.name}`
    const desc = [KIND[w.kind] ?? 'Workout', w.minutes ? `${w.minutes} min` : null].filter(Boolean).join(' · ')
    lines.push('BEGIN:VEVENT', `UID:${w.id}@chief-of-stuff`, `DTSTAMP:${stamp(w.updated_at || now.toISOString())}`)
    if (w.start_time && /^\d{2}:\d{2}$/.test(w.start_time)) {
      const [hh, mm] = w.start_time.split(':').map(Number)
      // Local wall-clock times: do the arithmetic in UTC so nothing shifts.
      const start = new Date(Date.UTC(y, m - 1, d, hh, mm))
      const end = new Date(start.getTime() + (w.minutes || 60) * 60_000)
      const local = (t: Date) => `${ymd(t)}T${pad(t.getUTCHours())}${pad(t.getUTCMinutes())}00`
      lines.push(`DTSTART;TZID=${timezone}:${local(start)}`, `DTEND;TZID=${timezone}:${local(end)}`)
    } else {
      const day = new Date(Date.UTC(y, m - 1, d))
      lines.push(`DTSTART;VALUE=DATE:${ymd(day)}`, `DTEND;VALUE=DATE:${ymd(new Date(day.getTime() + 86_400_000))}`, 'TRANSP:TRANSPARENT')
    }
    lines.push(`SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(desc)}`, 'END:VEVENT')
  }
  lines.push('END:VCALENDAR')
  return lines.map(fold).join('\r\n') + '\r\n'
}
