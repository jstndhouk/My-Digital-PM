/*
  "Kitchen mode": the small things that let the dashboard live on a counter all day.
  - Keep the screen on (Screen Wake Lock; iPadOS 16.4+). If the browser doesn't support it,
    set Auto-Lock to Never in iPad Settings instead.
  - Reload once a day at 3:30 am so app updates arrive without anyone touching it.
  - Know when we're offline, to say so quietly (the screen keeps showing the last data).
*/
import { useEffect, useLayoutEffect, useState, useSyncExternalStore, type RefObject } from 'react'

type WakeLockSentinel = { release: () => Promise<void>; addEventListener: (t: 'release', f: () => void) => void }
type WakeLockNav = Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinel> } }

/** Keeps the screen awake while the dashboard is open and visible. */
export function useWakeLock(): boolean {
  const [held, setHeld] = useState(false)
  useEffect(() => {
    const nav = navigator as WakeLockNav
    if (!nav.wakeLock) return
    let lock: WakeLockSentinel | null = null
    let gone = false
    const grab = async () => {
      if (gone || lock || document.visibilityState !== 'visible') return
      try {
        lock = await nav.wakeLock!.request('screen')
        setHeld(true)
        lock.addEventListener('release', () => {
          lock = null
          setHeld(false)
        })
      } catch {
        /* low battery mode or not allowed: the iPad's own Auto-Lock applies */
      }
    }
    // The lock drops whenever the app is hidden; take it again when it comes back.
    const onVisible = () => void grab()
    void grab()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      gone = true
      document.removeEventListener('visibilitychange', onVisible)
      void lock?.release()
    }
  }, [])
  return held
}

const RELOAD_AT = { h: 3, m: 30 }

/** Reloads the page once a day (3:30 am) to pick up app updates. */
export function useDailyReload(now: Date) {
  const [loadedAt] = useState(() => Date.now())
  useEffect(() => {
    const due = new Date(now)
    due.setHours(RELOAD_AT.h, RELOAD_AT.m, 0, 0)
    if (now >= due && loadedAt < due.getTime() && navigator.onLine) location.reload()
  }, [now, loadedAt])
}

const subscribe = (f: () => void) => {
  addEventListener('online', f)
  addEventListener('offline', f)
  return () => {
    removeEventListener('online', f)
    removeEventListener('offline', f)
  }
}

export function useOnline(): boolean {
  return useSyncExternalStore(subscribe, () => navigator.onLine, () => true)
}

/** Night is 10 pm to 5 am. Add ?night to the address to preview it any time. */
const preview = typeof location !== 'undefined' && new URLSearchParams(location.search).has('night')
export const isNight = (d: Date) => preview || d.getHours() >= 22 || d.getHours() < 5

/**
 * Keeps a column's content inside its box: sets the CSS variable --fit on it (1 down to `min`)
 * so sized parts (clock, quote, spacing) shrink just enough on busy days. Re-checks when the
 * content changes, the screen resizes or fonts finish loading. Runs before paint, so no flicker.
 */
export function useFitHeight(ref: RefObject<HTMLElement | null>, min = 0.6) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let busy = false
    const fit = () => {
      if (busy) return
      busy = true
      let f = 1
      el.style.setProperty('--fit', '1')
      while (el.scrollHeight > el.clientHeight + 1 && f > min) {
        f = Math.max(min, Math.round((f - 0.04) * 100) / 100)
        el.style.setProperty('--fit', String(f))
      }
      busy = false
    }
    fit()
    const ro = new ResizeObserver(fit)
    ro.observe(el)
    const mo = new MutationObserver(fit)
    mo.observe(el, { childList: true, subtree: true, characterData: true })
    void document.fonts?.ready.then(fit)
    return () => {
      ro.disconnect()
      mo.disconnect()
    }
  }, [ref, min])
}
