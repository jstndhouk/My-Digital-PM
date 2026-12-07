/*
  GET /api/workouts.ics?key=cosf_…  — your planned workouts as a calendar Apple
  Calendar subscribes to (webcal://…). The key is a separate, read-only feed key
  (Settings → Workouts); only its hash is stored, and the database function behind
  this can only read workouts. 30 days back to 90 days ahead.
*/
import { createClient } from '@supabase/supabase-js'
import { workoutsIcs, type FeedWorkout } from '../src/lib/icsWrite'

export const config = { runtime: 'edge' }

export default async function handler(req: Request): Promise<Response> {
  const key = new URL(req.url).searchParams.get('key') ?? ''
  if (!key.startsWith('cosf_')) return new Response('Not found', { status: 404 })

  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, { auth: { persistSession: false } })
  const { data, error } = await supabase.rpc('workouts_feed', { p_key: key })
  if (error) return new Response('Server error', { status: 500 })
  if (!data) return new Response('Not found', { status: 404 })

  const { timezone, workouts } = data as { timezone: string; workouts: FeedWorkout[] }
  return new Response(workoutsIcs(workouts, timezone), {
    headers: {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': 'inline; filename="workouts.ics"',
      'cache-control': 'private, max-age=300',
    },
  })
}
