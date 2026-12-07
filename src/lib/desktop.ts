/*
  Mac app (Tauri) helpers. Everything here is a no-op in the browser / iPhone PWA,
  and the Tauri libraries are loaded only inside the Mac app.
*/
import { getRows } from '@/data/api'
import { today } from './dates'

export const isDesktop = typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window
export const isCaptureWindow = isDesktop && new URLSearchParams(location.search).has('capture')

export async function hideThisWindow() {
  if (!isDesktop) return
  const { getCurrentWindow } = await import('@tauri-apps/api/window')
  await getCurrentWindow().hide()
}

/**
 * Native morning summary on the Mac: at 7:30 local time, built from the data already
 * on this computer (so it works offline). Once a day.
 */
export function startMorningNotifications() {
  if (!isDesktop || isCaptureWindow) return
  const KEY = 'cos-native-summary'
  const check = async () => {
    const now = new Date()
    const hhmm = now.getHours() * 60 + now.getMinutes()
    if (hhmm < 7 * 60 + 30 || hhmm > 10 * 60) return
    const t = today()
    if (localStorage.getItem(KEY) === t) return
    if (localStorage.getItem('cos-morning-enabled') === 'false') return

    const open = getRows('tasks').filter((x) => !x.deleted_at && !x.archived_at && !x.parent_id && x.status !== 'done')
    const overdue = open.filter((x) => !x.person_id && ((x.scheduled_for && x.scheduled_for < t) || (x.due_date && x.due_date < t)))
    const todays = open.filter(
      (x) => !x.person_id && !overdue.includes(x) && (x.scheduled_for === t || x.due_date === t),
    )
    const follow = open.filter((x) => x.person_id && ((x.scheduled_for ?? '9') <= t || (x.due_date ?? '9') <= t))
    const inbox = open.filter((x) => x.status === 'inbox').length
    const count = overdue.length + todays.length + follow.length
    const list = (xs: { title: string }[]) =>
      xs.slice(0, 3).map((x) => x.title).join(', ') + (xs.length > 3 ? ` +${xs.length - 3} more` : '')
    const lines = [
      overdue.length && `Overdue: ${list(overdue)}`,
      todays.length && `Today: ${list(todays)}`,
      follow.length && `${follow.length} follow-up${follow.length > 1 ? 's' : ''}`,
      inbox && `${inbox} in Inbox`,
    ].filter(Boolean) as string[]

    const n = await import('@tauri-apps/plugin-notification')
    let granted = await n.isPermissionGranted()
    if (!granted) granted = (await n.requestPermission()) === 'granted'
    if (!granted) return
    n.sendNotification({
      title: count ? `Good morning · ${count} on deck` : 'Good morning · clear day',
      body: lines.join('\n') || 'Nothing scheduled. Enjoy it.',
    })
    localStorage.setItem(KEY, t)
  }
  void check()
  setInterval(() => void check(), 60_000)
}
