/*
  POST /api/morning — the 8:00 morning summary.
  Called by Supabase pg_cron at 12:00 and 13:00 UTC with the shared x-cron-secret header;
  whichever call lands at 8:xx in your time zone sends (daylight saving safe), once per day.
  Add ?force=1 (still needs the secret) to send right now for testing.
*/
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { timingSafeEqual } from 'node:crypto'
import * as webpush from 'web-push'

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

interface Digest {
  user_id: string
  /** The user's local date, yyyy-MM-dd */
  today: string
  local_time: string
  enabled: boolean
  last_summary: string | null
  subscriptions: { endpoint: string; p256dh: string; auth: string }[]
  overdue: string[]
  today_titles: string[]
  due_today: number
  followups: string[]
  inbox: number
}

function list(items: string[], max = 3) {
  const shown = items.slice(0, max).join(', ')
  return items.length > max ? `${shown} +${items.length - max} more` : shown
}

function safeEqual(a: string, b: string) {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

export async function POST(request: Request): Promise<Response> {
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, CRON_SECRET } = process.env
  const secret = request.headers.get('x-cron-secret') ?? ''
  if (!CRON_SECRET || !safeEqual(secret, CRON_SECRET)) return json(403, { message: 'Forbidden' })
  if (!VAPID_PRIVATE_KEY || !VITE_VAPID_PUBLIC_KEY) return json(500, { message: 'Push isn’t configured' })
  const force = new URL(request.url).searchParams.get('force') === '1'

  const supabase = createClient(VITE_SUPABASE_URL!, VITE_SUPABASE_ANON_KEY!, { auth: { persistSession: false } })
  const { data, error } = await supabase.rpc('push_digest', { p_secret: secret })
  if (error) return json(500, { message: error.message })
  webpush.setVapidDetails(process.env.APP_URL || 'mailto:owner@example.com', VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

  const results: Record<string, unknown>[] = []
  for (const d of data as Digest[]) {
    if (!force) {
      if (!d.enabled) { results.push({ user: d.user_id, skipped: 'disabled' }); continue }
      if (d.last_summary === d.today) { results.push({ user: d.user_id, skipped: 'already sent' }); continue }
      if (!(d.local_time >= '07:45' && d.local_time < '08:30')) { results.push({ user: d.user_id, skipped: `local time ${d.local_time}` }); continue }
    }
    results.push(await sendSummary(supabase, secret, d))
  }
  return json(200, { ok: true, results })
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function sendSummary(supabase: SupabaseClient<any>, secret: string, d: Digest) {
  const todayList = d.today_titles
  const count = d.overdue.length + todayList.length + d.followups.length
  const title = count ? `Good morning · ${count} on deck` : 'Good morning · clear day'
  const lines: string[] = []
  if (d.overdue.length) lines.push(`Overdue: ${list(d.overdue)}`)
  if (todayList.length) lines.push(`Today: ${list(todayList)}`)
  if (d.due_today) lines.push(`${d.due_today} due today`)
  if (d.followups.length) lines.push(`Follow-ups: ${list(d.followups, 2)}`)
  if (d.inbox) lines.push(`${d.inbox} in Inbox`)
  if (!lines.length) lines.push('Nothing scheduled. Enjoy it.')
  const payload = JSON.stringify({ title, body: lines.join('\n'), url: '/', tag: `morning-${d.today}`, badge: count })

  let sent = 0
  for (const s of d.subscriptions) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 4 * 3600 })
      sent++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await supabase.rpc('push_prune', { p_secret: secret, p_endpoint: s.endpoint })
    }
  }
  if (sent) await supabase.rpc('push_mark_sent', { p_secret: secret, p_user: d.user_id, p_date: d.today })
  return { user: d.user_id, sent, count }
}
