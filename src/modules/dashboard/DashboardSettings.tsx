// Settings → Dashboard: where the weather is for (saved on this device) and which
// calendars to show (iCloud, Partiful, any .ics link) (saved to your account, so every device shares them).
import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { IconTrash } from '@/components/icons'
import { Button, IconButton, TextInput } from '@/components/ui'
import { setPrefs, usePrefs } from '@/data/settings'
import { toISODate } from '@/lib/dates'
import { useCalendar } from './calendar'
import { locateDevice, placeFromZip, savePlace, usePlace } from './place'

export function DashboardSettings() {
  const place = usePlace()
  const [zip, setZip] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const ref = useRef<HTMLDivElement>(null)

  // Links from the dashboard ("add a ZIP") land here.
  useEffect(() => {
    if (location.hash === '#dashboard') ref.current?.scrollIntoView({ block: 'center' })
  }, [])

  const run = (fn: () => Promise<unknown>) => {
    setBusy(true)
    setMsg(null)
    fn()
      .then(() => setZip(''))
      .catch((e: Error) => setMsg(e.message))
      .finally(() => setBusy(false))
  }

  return (
    <div ref={ref} id="dashboard" className="flex flex-col gap-3">
      <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3">
        <p className="text-meta text-muted">
          Weather location: <span className="text-ink">{place ? place.label : 'Not set yet'}</span>
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            run(() => placeFromZip(zip))
          }}
          className="flex flex-wrap gap-2"
        >
          <TextInput
            inputMode="numeric"
            maxLength={5}
            value={zip}
            onChange={(e) => setZip(e.target.value.replace(/\D/g, ''))}
            placeholder="ZIP code"
            className="max-w-40"
          />
          <Button variant="outline" disabled={busy || zip.length !== 5}>
            Use ZIP
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={() => run(locateDevice)}>
            Use this device’s location
          </Button>
          {place && (
            <Button type="button" variant="ghost" disabled={busy} onClick={() => savePlace(null)}>
              Clear
            </Button>
          )}
        </form>
        {msg && <p className="text-meta text-danger">{msg}</p>}
        <p className="text-meta text-dim">Saved on this device only. Set it on the iPad you use for the dashboard.</p>
      </div>
      <OpenOnStart />
      <CalendarLinks />
    </div>
  )
}

const looksLikeCalendar = (s: string) => /^(webcals?|https):\/\/[^\s/]+\.[^\s/]+/i.test(s.trim())

function CalendarLinks() {
  const prefs = usePrefs()
  const links = prefs.data?.calendars ?? []
  const today = toISODate(new Date())
  const cal = useCalendar(today)
  const qc = useQueryClient()
  const [url, setUrl] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const save = async (next: { url: string }[]) => {
    setBusy(true)
    setMsg(null)
    try {
      await setPrefs({ calendars: next })
      await qc.invalidateQueries({ queryKey: ['calendar'] })
      return true
    } catch (e) {
      setMsg((e as Error).message || 'Couldn’t save. Check your connection.')
      return false
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface p-3">
      <p className="text-meta text-muted">
        Calendars on the dashboard. For iCloud, turn on <span className="text-ink">Public Calendar</span> in the Calendar app and
        copy its link. For Partiful, copy your personal calendar link (the calendar icon under any event, then Google Calendar).
        Any webcal:// or .ics link works.
      </p>
      {links.length > 0 && (
        <ul className="divide-y divide-line rounded-md border border-line">
          {links.map((l, i) => {
            const info = cal.data?.calendars.find((c) => c.url === l.url)
            return (
              <li key={l.url} className="flex min-h-11 items-center gap-2 pl-3">
                <span className={info?.ok === false ? 'size-2 rounded-full bg-danger' : 'size-2 rounded-full bg-accent'} />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-ink">{info?.name ?? `Calendar ${i + 1}`}</div>
                  {info?.message && <div className="text-meta text-danger">{info.message}</div>}
                </div>
                <IconButton
                  label="Remove calendar"
                  disabled={busy}
                  onClick={() => void save(links.filter((x) => x.url !== l.url))}
                >
                  <IconTrash size={15} />
                </IconButton>
              </li>
            )
          })}
        </ul>
      )}
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          const v = url.trim()
          if (!looksLikeCalendar(v))
            return setMsg('That doesn’t look like a calendar link (it starts with webcal:// or https://).')
          if (links.some((l) => l.url === v)) return setMsg('That calendar is already added.')
          if (await save([...links, { url: v }])) setUrl('')
        }}
        className="flex gap-2"
      >
        <TextInput value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste a webcal:// or https:// calendar link" />
        <Button variant="outline" disabled={busy || !url.trim()}>
          Add
        </Button>
      </form>
      {msg && <p className="text-meta text-danger">{msg}</p>}
      {cal.isError && links.length > 0 && <p className="text-meta text-danger">{(cal.error as Error).message}</p>}
      <p className="text-meta text-dim">Anyone with a public link can see that calendar, so keep the links to yourself.</p>
    </div>
  )
}

const OPEN_KEY = 'cos-open-dashboard'

/** Per device: the app opens straight to the dashboard (for the kitchen iPad). */
function OpenOnStart() {
  const [on, setOn] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) === '1'
    } catch {
      return false
    }
  })
  const toggle = (v: boolean) => {
    setOn(v)
    try {
      if (v) localStorage.setItem(OPEN_KEY, '1')
      else localStorage.removeItem(OPEN_KEY)
    } catch {
      /* private mode */
    }
  }
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line bg-surface p-3">
      <input type="checkbox" checked={on} onChange={(e) => toggle(e.target.checked)} className="mt-0.5 size-5 accent-[var(--color-accent)]" />
      <span>
        <span className="block text-ink">Open to the dashboard on this device</span>
        <span className="block text-meta text-dim">For the kitchen iPad. Tap × on the dashboard to get to the rest of the app.</span>
      </span>
    </label>
  )
}
