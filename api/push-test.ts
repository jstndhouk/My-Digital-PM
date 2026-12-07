/*
  POST /api/push-test — send a test notification to all of the signed-in user's devices.
  Auth: the user's Supabase access token (Authorization: Bearer …). Reads only that user's
  push_subscriptions, through row-level security.
*/
import { createClient } from '@supabase/supabase-js'
import * as webpush from 'web-push'

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

export async function POST(request: Request): Promise<Response> {
  const token = (request.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { message: 'Sign in first' })
  const { VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY } = process.env
  if (!VAPID_PRIVATE_KEY || !VITE_VAPID_PUBLIC_KEY) return json(500, { message: 'Push isn’t configured on the server' })

  const supabase = createClient(VITE_SUPABASE_URL!, VITE_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data: user } = await supabase.auth.getUser(token)
  if (!user.user) return json(401, { message: 'Your session expired. Sign in again.' })

  const { data: subs, error } = await supabase.from('push_subscriptions').select('endpoint, p256dh, auth, device')
  if (error) return json(500, { message: error.message })
  if (!subs?.length) return json(400, { message: 'No devices have notifications turned on' })

  webpush.setVapidDetails(process.env.APP_URL || 'mailto:owner@example.com', VITE_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY)
  const payload = JSON.stringify({ title: 'Chief of Stuff', body: 'Notifications are working 👋', url: '/', tag: 'test' })
  let sent = 0
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 60 })
      sent++
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode
      if (code === 404 || code === 410) await supabase.from('push_subscriptions').delete().eq('endpoint', s.endpoint)
    }
  }
  return json(200, { message: sent ? `Test sent to ${sent} device${sent > 1 ? 's' : ''}` : 'Couldn’t reach any device; turn notifications off and on again' })
}
