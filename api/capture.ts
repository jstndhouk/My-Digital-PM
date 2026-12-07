/*
  POST /api/capture — add a task or shopping item from Apple Shortcuts, Siri, etc.

    curl -X POST https://<app>/api/capture \
      -H "x-api-key: cos_…" -H "content-type: application/json" \
      -d '{"text":"call Tom fri #follow !high"}'

  Body can be JSON {"text": "..."} or plain text. Responds {ok, message}.
  The API key is checked inside the database (only its hash is stored there),
  so this function needs no secret of its own.
*/
import { createClient } from '@supabase/supabase-js'
import { parseCapture, type CaptureContext, type Named } from '../src/lib/capture'

export const config = { runtime: 'edge' }

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })

/** 'yyyy-MM-dd' for "now" in the given time zone. */
function localToday(timeZone: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json(405, { ok: false, message: 'Use POST' })

  const url = new URL(req.url)
  const key = req.headers.get('x-api-key') ?? url.searchParams.get('key') ?? ''
  if (!key.startsWith('cos_')) return json(401, { ok: false, message: 'Missing or invalid API key' })

  let text = ''
  const type = req.headers.get('content-type') ?? ''
  try {
    if (type.includes('application/json')) {
      const body = (await req.json()) as { text?: unknown }
      text = typeof body.text === 'string' ? body.text : ''
    } else {
      text = await req.text()
    }
  } catch {
    return json(400, { ok: false, message: 'Could not read the request body' })
  }
  text = text.trim()
  if (!text) return json(400, { ok: false, message: 'Nothing to add' })
  if (text.length > 500) return json(400, { ok: false, message: 'That’s too long (500 characters max)' })

  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, {
    auth: { persistSession: false },
  })

  const ctxRes = await supabase.rpc('capture_context', { p_key: key })
  if (ctxRes.error) {
    const bad = /invalid api key/i.test(ctxRes.error.message)
    return json(bad ? 401 : 500, { ok: false, message: bad ? 'Invalid API key' : 'Server error' })
  }
  const c = ctxRes.data as { timezone: string; areas: Named[]; projects: Named[]; people: Named[]; stores: Named[] }
  const ctx: CaptureContext = { today: localToday(c.timezone), areas: c.areas, projects: c.projects, people: c.people, stores: c.stores }

  const parsed = parseCapture(text, ctx)
  const { tokens: _tokens, ...item } = parsed
  const ins = await supabase.rpc('capture_insert', { p_key: key, p_item: item })
  if (ins.error) return json(400, { ok: false, message: ins.error.message })
  return json(200, { ok: true, message: ins.data as string, parsed: item })
}
