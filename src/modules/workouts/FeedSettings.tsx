/*
  Settings → Workouts in Apple Calendar. Makes a private, read-only subscription link.
  Like capture keys, the key is shown once and only its hash is saved; a new link
  replaces the old one (the old one stops working).
*/
import { useState } from 'react'
import { setPrefs, usePrefs } from '@/data/settings'
import { Button, TextInput } from '@/components/ui'
import { notify } from '@/lib/toast'

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  return 'cosf_' + [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function FeedSettings() {
  const prefs = usePrefs()
  const has = Boolean(prefs.data?.feed_key_hash)
  const created = prefs.data?.feed_key_created as string | undefined
  const [link, setLink] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function make() {
    if (has && !confirm('Make a new link? The old one stops working, so remove the old subscription in Calendar.')) return
    setBusy(true)
    try {
      const key = newKey()
      await setPrefs({ feed_key_hash: await sha256Hex(key), feed_key_created: new Date().toISOString().slice(0, 10) })
      setLink(`webcal://${location.host}/api/workouts.ics?key=${key}`)
    } catch (e) {
      notify((e as Error).message || 'Couldn’t save. Check your connection.')
    } finally {
      setBusy(false)
    }
  }

  async function off() {
    if (!confirm('Turn off the calendar link? Your workouts will disappear from Apple Calendar.')) return
    await setPrefs({ feed_key_hash: null, feed_key_created: null })
    setLink(null)
  }

  return (
    <div className="space-y-2 rounded-lg border border-line bg-surface p-3">
      <p className="text-meta text-muted">
        Subscribe once in Apple Calendar and your planned workouts show up there by themselves (refreshed about every hour). Workouts with no time are
        all-day events.
      </p>
      {link ? (
        <div className="space-y-2 rounded-md border border-accent/40 bg-accent-soft p-2.5">
          <p className="text-meta text-ink">Your link (shown only now; it’s private, like a password):</p>
          <TextInput readOnly value={link} onFocus={(e) => e.target.select()} className="font-mono text-[12px]" />
          <div className="flex flex-wrap gap-2">
            <a href={link} className="inline-flex min-h-11 items-center rounded-md bg-accent px-3 text-[13px] font-semibold text-on-accent md:min-h-8">
              Add to Calendar
            </a>
            <Button
              variant="outline"
              onClick={() => void navigator.clipboard.writeText(link).then(() => notify('Link copied'))}
            >
              Copy link
            </Button>
          </div>
          <p className="text-meta text-muted">
            On iPhone or iPad: tap Add to Calendar, then Subscribe. On the Mac: Calendar → File → New Calendar Subscription, and paste the link.
          </p>
        </div>
      ) : has ? (
        <p className="text-meta text-ink">A calendar link is set up{created ? ` (made ${created})` : ''}.</p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button variant={has ? 'outline' : 'primary'} disabled={busy || prefs.isLoading} onClick={() => void make()}>
          {has ? 'Make a new link' : 'Make my calendar link'}
        </Button>
        {has && (
          <Button variant="danger" onClick={() => void off()}>
            Turn off
          </Button>
        )}
      </div>
    </div>
  )
}
