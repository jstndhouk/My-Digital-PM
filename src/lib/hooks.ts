import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'

const desktopQuery = '(min-width: 768px)'

/** True on Mac-size screens (≥768px). Phone layout below that. */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mq = matchMedia(desktopQuery)
      mq.addEventListener('change', cb)
      return () => mq.removeEventListener('change', cb)
    },
    () => matchMedia(desktopQuery).matches,
  )
}

/**
 * The task editor is opened with ?task=<id> in the URL, so the phone's back
 * gesture closes it and a task can be linked to.
 */
export function useTaskPanel() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  const openId = params.get('task')

  const open = useCallback(
    (id: string) => {
      const next = new URLSearchParams(location.search)
      next.set('task', id)
      const alreadyOpen = Boolean(params.get('task'))
      navigate(
        { pathname: location.pathname, search: next.toString() },
        { replace: alreadyOpen, state: { panel: true } },
      )
    },
    [location.pathname, location.search, navigate, params],
  )

  const close = useCallback(() => {
    if ((location.state as { panel?: boolean } | null)?.panel) navigate(-1)
    else {
      const next = new URLSearchParams(location.search)
      next.delete('task')
      navigate({ pathname: location.pathname, search: next.toString() }, { replace: true })
    }
  }, [location, navigate])

  return { openId, open, close }
}

/** A text field that saves after you pause typing (and on blur), without lag while typing. */
export function useDraftField(value: string, save: (v: string) => void, delay = 500) {
  const [draft, setDraft] = useState(value)
  const timer = useRef<number | undefined>(undefined)
  const dirty = useRef(false)
  const saveRef = useRef(save)
  saveRef.current = save

  // Take on outside changes (e.g. from another device) when not typing.
  useEffect(() => {
    if (!dirty.current) setDraft(value)
  }, [value])

  const flush = useCallback(() => {
    window.clearTimeout(timer.current)
    if (dirty.current) {
      dirty.current = false
      saveRef.current(draftRef.current)
    }
  }, [])
  const draftRef = useRef(draft)
  draftRef.current = draft

  useEffect(() => flush, [flush])

  const onChange = (v: string) => {
    setDraft(v)
    dirty.current = true
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(flush, delay)
  }
  return { value: draft, onChange, onBlur: flush }
}

/** Remembered UI preference in localStorage (per device). */
export function useLocalPref<T>(key: string, initial: T): [T, (v: T) => void] {
  const [v, setV] = useState<T>(() => {
    try {
      const s = localStorage.getItem(key)
      return s ? (JSON.parse(s) as T) : initial
    } catch {
      return initial
    }
  })
  const set = useCallback(
    (nv: T) => {
      setV(nv)
      try {
        localStorage.setItem(key, JSON.stringify(nv))
      } catch {
        /* ignore */
      }
    },
    [key],
  )
  return [v, set]
}

export function useOnline(): boolean {
  return useSyncExternalStore(
    (cb) => {
      addEventListener('online', cb)
      addEventListener('offline', cb)
      return () => {
        removeEventListener('online', cb)
        removeEventListener('offline', cb)
      }
    },
    () => navigator.onLine,
  )
}
