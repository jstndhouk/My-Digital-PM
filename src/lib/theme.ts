import { useSyncExternalStore } from 'react'

/**
 * Light / dark / follow-the-system, saved on this device.
 * The resolved theme goes on <html data-theme="…">, which swaps every colour token in index.css.
 * index.html runs the same logic before the first paint so there's no flash.
 */
export type ThemePref = 'system' | 'light' | 'dark'

const KEY = 'cos-theme'
const media = typeof window !== 'undefined' ? window.matchMedia('(prefers-color-scheme: light)') : null
const listeners = new Set<() => void>()

export function getThemePref(): ThemePref {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'light' || v === 'dark' ? v : 'system'
  } catch {
    return 'system'
  }
}

let forced: 'dark' | null = null

function apply() {
  const pref = getThemePref()
  const theme = forced ?? (pref === 'system' ? (media?.matches ? 'light' : 'dark') : pref)
  document.documentElement.dataset.theme = theme
  // Status bar / window chrome colour = the canvas colour
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f6f6f3' : '#0b0c0e')
}

export function setThemePref(pref: ThemePref) {
  try {
    if (pref === 'system') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, pref)
  } catch {
    /* private mode: still applies for this session */
  }
  apply()
  listeners.forEach((l) => l())
}

export function initTheme() {
  apply()
  media?.addEventListener('change', apply)
}

export function useThemePref(): ThemePref {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    getThemePref,
  )
}

/** The kitchen dashboard is always dark. Returns a function that hands control back to Settings. */
export function forceDark(): () => void {
  forced = 'dark'
  apply()
  return () => {
    forced = null
    apply()
  }
}
