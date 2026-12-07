/*
  POST /api/review-reminder — the Sunday weekly-review nudge.
  Called by Supabase pg_cron at 16:00 and 17:00 UTC on Sundays with the shared
  x-cron-secret header; whichever call lands at 12 noon in your time zone sends, once,
  unless this week's review is already finished. ?force=1 (still needs the secret) sends now.
*/
import { createClient } from '@supabase/supabase-js'
import { timingSafeEqual } from 'node:crypto'
import * as webpush from 'web-push'

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

interface Due {
  user_id: string
  today: string
  local_time: string
  dow: number
  enabled: boolean
  last_ping: string | null
  review: { step: number; completed: boolean } | null
  subscriptions: { endpoint: string; p256dh: string; auth: string }[]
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
  const { data, error } = await supabase.rpc('review_reminder_due', { p_secret: secret })
  if (error) return json(500, { message: error.message })
  webpush.setVapidDetails(process.env.APP_URL || 'mailto:owner@example.com', VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)

  const results: Record<string, unknown>[] = []
  for (const d of data as Due[]) {
    const skip = (why: string) => results.push({ user: d.user_id, skipped: why })
    if (d.review?.completed) { skip('review done'); continue }
    if (!force) {
      if (!d.enabled) { skip('disabled'); continue }
      if (d.dow !== 0) { skip('not Sunday'); continue }
      if (d.last_ping === d.today) { skip('already sent'); continue }
      if (!(d.local_time >= '11:45' && d.local_time < '13:00')) { skip(`local time ${d.local_time}`); continue }
    }
    const body = d.review
      ? `You’re partway through. Pick up at step ${Math.min(d.review.step, 7) + 1} of 8.`
      : 'About 20 minutes to clear the Inbox, check projects and plan the week.'
    const payload = JSON.stringify({ title: 'Time for your weekly review', body, url: '/review', tag: `review-${d.today}` })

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
    if (sent) await supabase.rpc('review_reminder_mark', { p_secret: secret, p_user: d.user_id, p_date: d.today })
    results.push({ user: d.user_id, sent })
  }
  return json(200, { ok: true, results })
}
