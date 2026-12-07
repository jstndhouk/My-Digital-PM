/*
  /api/nutrition — a day's food totals for an iPhone Shortcut that logs them to Apple Health.

    GET  /api/nutrition            → yesterday (in your time zone)
    GET  /api/nutrition?date=2026-11-28
      → {ok, date, calories, protein, carbs, fat, known, partial, sent, log, next, message}
    POST /api/nutrition {"date":"2026-11-28"}   → marks that day as logged

  `log` (and `next: "log"`, easier to test in Shortcuts' If) is true only when the day has numbers and hasn't been sent yet, so the Shortcut
  can run more than once a day without double-counting (Health adds entries up, and a
  Shortcut can't take one back). Uses the capture key (x-api-key header or ?key=).
*/
import { createClient } from '@supabase/supabase-js'

export const config = { runtime: 'edge' }

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

const isDate = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s)

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url)
  const key = req.headers.get('x-api-key') ?? url.searchParams.get('key') ?? ''
  if (!key.startsWith('cos_')) return json(401, { ok: false, message: 'Missing or invalid API key' })

  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  })
  const fail = (message: string) => {
    const bad = /invalid api key/i.test(message)
    return json(bad ? 401 : 500, { ok: false, message: bad ? 'Invalid API key' : 'Server error' })
  }

  if (req.method === 'GET') {
    const date = url.searchParams.get('date')
    if (date && !isDate(date)) return json(400, { ok: false, message: 'date must be yyyy-mm-dd' })
    const res = await supabase.rpc('nutrition_day', { p_key: key, p_date: date || null })
    if (res.error) return fail(res.error.message)
    const d = res.data as { date: string; calories: number; protein: number; carbs: number; fat: number; known: boolean; partial: boolean; sent: boolean }
    const log = d.known && !d.sent
    const message = !d.known
      ? `No meals with numbers on ${d.date}`
      : d.sent
        ? `${d.date} is already in Apple Health`
        : `${d.partial ? '≈' : ''}${d.calories} cal · P ${d.protein}g · C ${d.carbs}g · F ${d.fat}g`
    return json(200, { ok: true, ...d, log, next: log ? 'log' : 'skip', message })
  }

  if (req.method === 'POST') {
    let date: unknown = url.searchParams.get('date')
    try {
      if ((req.headers.get('content-type') ?? '').includes('application/json')) date = ((await req.json()) as { date?: unknown }).date ?? date
    } catch {
      return json(400, { ok: false, message: 'Could not read the request body' })
    }
    if (!isDate(date)) return json(400, { ok: false, message: 'Send {"date":"yyyy-mm-dd"}' })
    const res = await supabase.rpc('nutrition_mark_sent', { p_key: key, p_date: date })
    if (res.error) return fail(res.error.message)
    return json(200, { ok: true, message: `Logged ${date} to Apple Health` })
  }

  return json(405, { ok: false, message: 'Use GET or POST' })
}
