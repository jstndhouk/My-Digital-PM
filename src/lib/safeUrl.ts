// Guards for server functions that fetch a link the user gave us (calendars, recipes).
// Pure; shared by api/ functions.

/** webcal:// → https://; refuses plain http, logins in the URL, bare IP addresses and local names. */
export function safeUrl(raw: string): URL | null {
  try {
    const u = new URL(raw.trim().replace(/^webcals?:\/\//i, 'https://'))
    if (u.protocol !== 'https:' || u.username || u.password) return null
    const h = u.hostname.toLowerCase()
    if (!h.includes('.') || h.endsWith('.local') || h.endsWith('.internal') || h === 'localhost') return null
    if (/^[\d.]+$/.test(h) || h.startsWith('[')) return null // IP literals
    return u
  } catch {
    return null
  }
}

/** Reads a response body, giving up (null) past `max` bytes. */
export async function readCapped(res: Response, max: number): Promise<string | null> {
  const len = Number(res.headers.get('content-length') ?? 0)
  if (len > max) return null
  const reader = res.body?.getReader()
  if (!reader) return res.text()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > max) {
      await reader.cancel()
      return null
    }
    chunks.push(value)
  }
  const all = new Uint8Array(size)
  let o = 0
  for (const c of chunks) {
    all.set(c, o)
    o += c.byteLength
  }
  return new TextDecoder().decode(all)
}
