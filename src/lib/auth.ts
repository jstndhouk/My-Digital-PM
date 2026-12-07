import { useSyncExternalStore } from 'react'
import { hasStoredSession, supabase } from './supabase'
import { clearLocalData } from '@/data/sync'
import { DEMO } from '@/dev/flag'

/*
  Signed-in state is read synchronously from the saved session at startup, so the app
  renders from cache immediately. supabase-js refreshes the token in the background.
*/
let signedIn = hasStoredSession() || DEMO
const listeners = new Set<() => void>()

supabase.auth.onAuthStateChange((event, session) => {
  const next = Boolean(session)
  // A failed token refresh while offline is not a sign-out; only trust explicit events.
  if (event === 'SIGNED_OUT' || next) {
    if (next !== signedIn) {
      signedIn = next
      for (const l of listeners) l()
    }
  }
})

export function useSignedIn(): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => signedIn,
  )
}

export async function sendSignInEmail(email: string) {
  return supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: false, emailRedirectTo: location.origin },
  })
}

/** For the home-screen app: type the code from the email instead of tapping the link. */
export async function verifyCode(email: string, token: string) {
  return supabase.auth.verifyOtp({ email, token, type: 'email' })
}

/**
 * Password sign-in. Needed for the iPhone home-screen app: email links open in Safari,
 * which has separate storage, and the built-in Supabase email has no code to type.
 */
export async function signInWithPassword(email: string, password: string) {
  return supabase.auth.signInWithPassword({ email, password })
}

/** Set or change the password (while signed in, e.g. after using an email link once). */
export async function setPassword(password: string) {
  return supabase.auth.updateUser({ password })
}

export async function signOut() {
  await supabase.auth.signOut()
  await clearLocalData()
}
