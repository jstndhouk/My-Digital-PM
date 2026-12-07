import { useEffect, useState } from 'react'
import { disablePush, enablePush, pushState, sendTestPush, type PushState } from '@/lib/push'
import { supabase } from '@/lib/supabase'
import { notify } from '@/lib/toast'
import { Button } from './ui'

const MESSAGES: Record<PushState, string> = {
  unsupported: 'This browser can’t receive notifications.',
  'needs-install': 'On iPhone, notifications only work in the home-screen app. Open Chief of Stuff from your home screen, then come back here.',
  denied: 'Notifications are blocked for this app. On iPhone: Settings → Notifications → Chief → Allow Notifications.',
  off: 'Off on this device.',
  on: 'On for this device.',
}

export function NotificationSettings() {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)
  const [morning, setMorning] = useState(true)
  const [review, setReview] = useState(true)

  useEffect(() => {
    void pushState().then(setState)
    void supabase
      .from('settings')
      .select('prefs')
      .maybeSingle()
      .then(({ data }) => {
        const p = data?.prefs as { morning_enabled?: boolean; review_reminder_enabled?: boolean } | undefined
        setMorning(p?.morning_enabled !== false)
        setReview(p?.review_reminder_enabled !== false)
      })
  }, [])

  async function run(fn: () => Promise<unknown>, ok?: string) {
    setBusy(true)
    try {
      const r = await fn()
      notify(typeof r === 'string' ? r : (ok ?? 'Done'))
    } catch (e) {
      notify((e as Error).message)
    }
    setBusy(false)
    setState(await pushState())
  }

  async function toggleReview(v: boolean) {
    setReview(v)
    const { data } = await supabase.from('settings').select('prefs').maybeSingle()
    await supabase
      .from('settings')
      .update({ prefs: { ...(data?.prefs ?? {}), review_reminder_enabled: v } })
      .not('user_id', 'is', null)
  }

  async function toggleMorning(v: boolean) {
    setMorning(v)
    localStorage.setItem('cos-morning-enabled', String(v)) // read by the Mac app's own notification
    const { data } = await supabase.from('settings').select('prefs').maybeSingle()
    await supabase
      .from('settings')
      .update({ prefs: { ...(data?.prefs ?? {}), morning_enabled: v } })
      .not('user_id', 'is', null)
  }

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-3 md:rounded-lg">
      <div className="flex items-center gap-2">
        <span className={`size-2 rounded-full ${state === 'on' ? 'bg-accent' : 'bg-dim'}`} />
        <span className="text-[13px]">{state ? MESSAGES[state] : 'Checking…'}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {state === 'off' && (
          <Button variant="primary" disabled={busy} onClick={() => void run(enablePush, 'Notifications on')}>
            Turn on for this device
          </Button>
        )}
        {state === 'on' && (
          <>
            <Button variant="primary" disabled={busy} onClick={() => void run(sendTestPush)}>
              Send a test
            </Button>
            <Button disabled={busy} onClick={() => void run(disablePush, 'Notifications off')}>
              Turn off here
            </Button>
          </>
        )}
      </div>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-line pt-3 md:min-h-8">
        <input type="checkbox" checked={morning} onChange={(e) => void toggleMorning(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
        <span>
          <span className="block text-[14px]">Morning summary at 8:00</span>
          <span className="block text-meta text-muted">Overdue, today, due dates and follow-ups, sent to every device that’s turned on.</span>
        </span>
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 border-t border-line pt-3 md:min-h-8">
        <input type="checkbox" checked={review} onChange={(e) => void toggleReview(e.target.checked)} className="size-4 accent-[var(--color-accent)]" />
        <span>
          <span className="block text-[14px]">Weekly review reminder, Sundays at 12 noon</span>
          <span className="block text-meta text-muted">Skipped if you’ve already finished this week’s review.</span>
        </span>
      </label>
    </div>
  )
}
