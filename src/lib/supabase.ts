import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)

/** Where supabase-js keeps the session. Read synchronously at startup so we never wait to render. */
export const AUTH_STORAGE_KEY = 'cos-auth'

export const supabase = createClient(url ?? 'http://localhost:54321', anonKey ?? 'missing-key', {
  auth: {
    storageKey: AUTH_STORAGE_KEY,
    persistSession: true,
    autoRefreshToken: true, // refresh token renews quietly, so the session lasts indefinitely
    detectSessionInUrl: true, // magic link lands here with the session in the URL
  },
  realtime: { params: { eventsPerSecond: 20 } },
})

/** True if a session was saved on this device — lets us show the app instantly, before any network check. */
export function hasStoredSession(): boolean {
  try {
    if (location.hash.includes('access_token=')) return true
    return Boolean(localStorage.getItem(AUTH_STORAGE_KEY))
  } catch {
    return false
  }
}
