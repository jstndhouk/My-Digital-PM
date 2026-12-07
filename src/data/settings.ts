// Server-side preferences (settings.prefs): the time zone (so the capture API and morning
// summary know what "today" means for you), notification choices, dashboard calendars.
import { useQuery } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { queryClient } from './sync'

export async function syncTimeZone() {
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone
  const { data } = await supabase.from('settings').select('prefs').maybeSingle()
  const prefs = (data?.prefs ?? {}) as Record<string, unknown>
  if (prefs.timezone === tz) return
  await supabase.from('settings').update({ prefs: { ...prefs, timezone: tz } }).not('user_id', 'is', null)
}

// ───────────── prefs as a cached query ─────────────
// Read once and kept in the saved cache; changes are applied to the cache first, then saved.

export interface Prefs {
  timezone?: string
  morning_enabled?: boolean
  /** iCloud public calendar links for the dashboard. */
  calendars?: { url: string }[]
  /** Workouts calendar feed: SHA-256 of the read-only key, and when it was made. */
  feed_key_hash?: string | null
  feed_key_created?: string | null
  /** Daily macro targets in grams (Meals plan shows totals against them). */
  macro_targets?: { protein: number; carbs: number; fat: number } | null
  /** Days the Health Shortcut has logged (newest first, set by /api/nutrition). */
  health_nutrition_sent?: string[]
  [k: string]: unknown
}

const PREFS = ['prefs']

async function fetchPrefs(): Promise<Prefs> {
  const { data, error } = await supabase.from('settings').select('prefs').maybeSingle()
  if (error) throw error
  return (data?.prefs ?? {}) as Prefs
}

export function usePrefs() {
  return useQuery({ queryKey: PREFS, queryFn: fetchPrefs, staleTime: 5 * 60_000 })
}

/** Merge `patch` into prefs. Needs a connection (settings changes are rare). */
export async function setPrefs(patch: Partial<Prefs>): Promise<void> {
  const before = queryClient.getQueryData<Prefs>(PREFS)
  queryClient.setQueryData<Prefs>(PREFS, { ...before, ...patch })
  try {
    const current = await fetchPrefs() // freshest copy, so other keys aren't lost
    const { error } = await supabase.from('settings').update({ prefs: { ...current, ...patch } }).not('user_id', 'is', null)
    if (error) throw error
    queryClient.setQueryData<Prefs>(PREFS, { ...current, ...patch })
  } catch (e) {
    queryClient.setQueryData(PREFS, before)
    throw e
  }
}
