/*
  GET /api/calendar?from=ISO&to=ISO&fromDay=yyyy-MM-dd&toDay=yyyy-MM-dd
  Events from the signed-in user's calendar links (iCloud public calendars, Partiful,
  any .ics feed; saved in settings.prefs.calendars), repeats expanded, for the dashboard.

  Why a server function: browsers can't read most calendar links directly (the sites
  don't allow cross-site requests). Auth is the user's Supabase token; the links are
  read through row-level security, so this function has no secret of its own and only
  ever fetches links the user saved. Guards: https only, no local/private addresses,
  10 s timeout, 5 MB cap, and the reply must actually be a calendar.
*/
import { createClient } from '@supabase/supabase-js'
import { parseIcs, type CalEvent } from '../src/lib/ics'
import { readCapped, safeUrl } from '../src/lib/safeUrl'

export const config = { runtime: 'edge' }

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' } })

const DAY = /^\d{4}-\d{2}-\d{2}$/

const MAX_BYTES = 5 * 1024 * 1024

/** A friendly name for a calendar with no name of its own. */
function nameFor(u: URL, i: number): string {
  if (/(^|\.)partiful\.com$/.test(u.hostname)) return 'Partiful'
  if (/(^|\.)icloud\.com$/.test(u.hostname)) return `iCloud calendar ${i + 1}`
  return `Calendar ${i + 1}`
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') return json(405, { message: 'Use GET' })
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { message: 'Sign in first' })

  const q = new URL(req.url).searchParams
  const from = new Date(q.get('from') ?? '')
  const to = new Date(q.get('to') ?? '')
  const fromDay = q.get('fromDay') ?? ''
  const toDay = q.get('toDay') ?? ''
  if (isNaN(+from) || isNaN(+to) || to <= from || +to - +from > 40 * 86400_000 || !DAY.test(fromDay) || !DAY.test(toDay)) {
    return json(400, { message: 'Bad date range' })
  }

  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: user } = await supabase.auth.getUser(token)
  if (!user.user) return json(401, { message: 'Your session expired. Sign in again.' })

  const { data, error } = await supabase.from('settings').select('prefs').maybeSingle()
  if (error) return json(500, { message: error.message })
  const links = ((data?.prefs as { calendars?: { url: string }[] } | null)?.calendars ?? []).slice(0, 12)

  const calendars: { url: string; name: string; ok: boolean; message?: string }[] = []
  const events: CalEvent[] = []
  await Promise.all(
    links.map(async ({ url }, i) => {
      const u = safeUrl(url)
      const entry = { url, name: `Calendar ${i + 1}`, ok: false as boolean, message: undefined as string | undefined }
      calendars[i] = entry
      if (!u) {
        entry.message = 'Not a calendar link this app can read (it should start with webcal:// or https://)'
        return
      }
      entry.name = nameFor(u, i)
      try {
        const res = await fetch(u, { headers: { accept: 'text/calendar' }, redirect: 'follow', signal: AbortSignal.timeout(10_000) })
        if (!res.ok) {
          entry.message = res.status === 404 ? 'Link not found. Is the calendar still shared?' : `The calendar site said ${res.status}`
          return
        }
        const text = await readCapped(res, MAX_BYTES)
        if (text === null) {
          entry.message = 'This calendar is too big to read (over 5 MB)'
          return
        }
        if (!text.trimStart().startsWith('BEGIN:VCALENDAR')) {
          entry.message = 'That link isn’t a calendar feed. Look for a “subscribe” or “sync” link.'
          return
        }
        const parsed = parseIcs(text, { from, to, fromDay, toDay }, entry.name)
        entry.name = parsed.name
        entry.ok = true
        events.push(...parsed.events)
      } catch {
        entry.message = 'Couldn’t read this calendar'
      }
    }),
  )
  events.sort((a, b) => (a.allDay === b.allDay ? a.start.localeCompare(b.start) : a.allDay ? -1 : 1))
  return json(200, { calendars, events })
}
