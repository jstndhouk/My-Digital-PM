// Screenshots of the app in demo mode (made-up data) at iPhone, Mac and iPad sizes.
// Needs the dev server running (npm run dev). Usage: node scripts/screenshots.mjs [outDir]
// Drives a throwaway headless Chrome over the DevTools protocol; the clock is fixed to a
// Tuesday morning so the screens look lived-in.
import { spawn } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const BASE = process.env.BASE ?? 'http://localhost:5173'
const OUT = process.argv[2] ?? 'screenshots'
const CLOCK = process.env.CLOCK ?? '2026-12-01T08:40:00'
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const PORT = 9333
const STORE = '00000000-0000-4000-8000-0000000000aa'

const DEVICES = {
  iphone: { width: 393, height: 852, deviceScaleFactor: 3, mobile: true, ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' },
  mac: { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false },
  ipad: { width: 1180, height: 820, deviceScaleFactor: 2, mobile: true, ua: 'Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1' },
}
const SHOTS = [
  ['iphone', 'today', '/'],
  ['iphone', 'week', '/week'],
  ['iphone', 'board', '/board'],
  ['iphone', 'meals', '/meals'],
  ['iphone', 'shopping', `/shopping/${STORE}`],
  ['iphone', 'store-mode', `/shopping/${STORE}/go`],
  ['iphone', 'workouts', '/workouts'],
  ['iphone', 'travel', '/travel'],
  ['iphone', 'trip', '/travel/00000000-0000-4000-8000-0000000000bb'],
  ['mac', 'today', '/'],
  ['mac', 'week', '/week'],
  ['mac', 'board', '/board'],
  ['mac', 'meals', '/meals'],
  ['mac', 'shopping', `/shopping/${STORE}`],
  ['mac', 'workouts', '/workouts'],
  ['mac', 'travel', '/travel'],
  ['mac', 'trip', '/travel/00000000-0000-4000-8000-0000000000bb'],
  ['mac', 'dashboard', '/dashboard'],
  ['ipad', 'dashboard', '/dashboard'],
]
const only = process.env.ONLY?.split(',')

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const profile = mkdtempSync(join(tmpdir(), 'cos-shots-'))
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${PORT}`, `--user-data-dir=${profile}`, '--hide-scrollbars', '--no-first-run', '--no-default-browser-check', 'about:blank'], { stdio: 'ignore' })

let ws
let seq = 0
const waiting = new Map()
const events = []
function send(method, params = {}, sessionId) {
  const id = ++seq
  ws.send(JSON.stringify({ id, method, params, sessionId }))
  return new Promise((resolve, reject) => waiting.set(id, { resolve, reject }))
}

try {
  let version
  for (let i = 0; i < 50 && !version; i++) {
    await sleep(200)
    version = await fetch(`http://127.0.0.1:${PORT}/json/version`).then((r) => r.json()).catch(() => null)
  }
  ws = new WebSocket(version.webSocketDebuggerUrl)
  await new Promise((r) => ws.addEventListener('open', r))
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data)
    if (m.id && waiting.has(m.id)) {
      const w = waiting.get(m.id)
      waiting.delete(m.id)
      if (m.error) w.reject(new Error(m.error.message))
      else w.resolve(m.result)
    } else if (m.method) events.push(m)
  })
  mkdirSync(OUT, { recursive: true })
  const clock = `(() => { const fixed = new Date(${JSON.stringify(CLOCK)}).getTime(); const R = Date; const t0 = R.now();
    const now = () => fixed + (R.now() - t0);
    class D extends R { constructor(...a) { a.length ? super(...a) : super(now()) } static now() { return now() } }
    window.Date = D })()`

  for (const [device, name, path] of SHOTS) {
    if (only && !only.includes(`${device}-${name}`) && !only.includes(device)) continue
    const dev = DEVICES[device]
    const { targetId } = await send('Target.createTarget', { url: 'about:blank' })
    const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true })
    const s = (m, p) => send(m, p, sessionId)
    await s('Page.enable')
    if (process.env.DEBUG) await s('Runtime.enable')
    await s('Emulation.setDeviceMetricsOverride', { width: dev.width, height: dev.height, deviceScaleFactor: dev.deviceScaleFactor, mobile: dev.mobile })
    if (dev.ua) await s('Emulation.setUserAgentOverride', { userAgent: dev.ua })
    if (dev.mobile) await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'reduce' }] })
    await s('Page.addScriptToEvaluateOnNewDocument', { source: clock })
    await s('Page.navigate', { url: `${BASE}${path}${path.includes('?') ? '&' : '?'}demo` })
    await sleep(4000)
    if (process.env.EVAL) console.log(' eval', JSON.stringify((await s('Runtime.evaluate', { expression: process.env.EVAL, awaitPromise: true, returnByValue: true })).result.value))
    const { data } = await s('Page.captureScreenshot', { format: 'png' })
    const file = join(OUT, `${device}-${name}.png`)
    writeFileSync(file, Buffer.from(data, 'base64'))
    console.log('saved', file)
    if (process.env.DEBUG)
      for (const e of events.splice(0))
        if (e.method === 'Runtime.consoleAPICalled') console.log(' console', e.params.type, e.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300))
        else if (e.method === 'Runtime.exceptionThrown') console.log(' error', e.params.exceptionDetails.exception?.description?.slice(0, 400))
    await send('Target.closeTarget', { targetId })
  }
} finally {
  ws?.close()
  chrome.kill()
  await sleep(300)
  rmSync(profile, { recursive: true, force: true })
}
