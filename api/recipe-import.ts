/*
  POST /api/recipe-import  { "url": "https://…" }  →  { recipe } or { message }
  Fetches a recipe page and reads the machine-readable recipe most sites include
  (schema.org Recipe). Signed-in only (the user's Supabase token); same link guards as
  the calendar reader: https only, no IP addresses or local names, 10 s, 3 MB.
  Nothing is saved here; the app fills the recipe editor and you press Save.
*/
import { createClient } from '@supabase/supabase-js'
import { extractRecipe } from '../src/lib/recipeLd'
import { readCapped, safeUrl } from '../src/lib/safeUrl'

export const config = { runtime: 'edge' }

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'private, no-store' } })

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json(405, { message: 'Use POST' })
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return json(401, { message: 'Sign in first' })

  const supabase = createClient(process.env.VITE_SUPABASE_URL!, process.env.VITE_SUPABASE_ANON_KEY!, { auth: { persistSession: false } })
  const { data: user } = await supabase.auth.getUser(token)
  if (!user.user) return json(401, { message: 'Your session expired. Sign in again.' })

  let raw = ''
  try {
    raw = String(((await req.json()) as { url?: unknown }).url ?? '')
  } catch {
    return json(400, { message: 'Send {"url": "…"}' })
  }
  const url = safeUrl(raw)
  if (!url) return json(400, { message: 'That isn’t a web link this app can open (it should start with https://).' })

  let html: string | null
  try {
    const res = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(10_000),
      headers: {
        accept: 'text/html,application/xhtml+xml',
        // A normal browser-like identity; some recipe sites refuse unknown clients.
        'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15',
      },
    })
    if (!res.ok) return json(502, { message: `The site said ${res.status}. Paste the recipe instead.` })
    html = await readCapped(res, 3 * 1024 * 1024)
  } catch {
    return json(502, { message: 'Couldn’t reach that page. Paste the recipe instead.' })
  }
  if (html === null) return json(502, { message: 'That page is too big to read. Paste the recipe instead.' })

  const recipe = extractRecipe(html)
  if (!recipe) return json(422, { message: 'That page doesn’t include recipe details this app can read. Paste it instead.' })
  return json(200, { recipe: { ...recipe, source_url: url.toString() } })
}
