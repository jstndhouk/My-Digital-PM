import { lazy, Suspense } from 'react'
import { LookupProvider } from './data/lookups'
import { isCaptureWindow } from './lib/desktop'
import { Shell } from './components/Shell'
import { useSignedIn } from './lib/auth'
import { supabaseConfigured } from './lib/supabase'
import { DEMO } from './dev/flag'

const SignIn = lazy(() => import('./routes/SignIn'))
const CaptureWindow = lazy(() => import('./routes/CaptureWindow'))

export default function App() {
  const signedIn = useSignedIn()

  // Demo mode needs no database, so it runs even before Supabase is set up.
  if (!supabaseConfigured && !DEMO) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-center text-muted">
        Supabase isn't configured. Copy <code className="mx-1 text-ink">.env.example</code> to{' '}
        <code className="mx-1 text-ink">.env.local</code> and fill in the URL and anon key,
        or run <code className="mx-1 text-ink">npm run demo</code> to try it with sample data.
      </div>
    )
  }
  if (isCaptureWindow) {
    return (
      <Suspense fallback={null}>
        <LookupProvider>
          <CaptureWindow />
        </LookupProvider>
      </Suspense>
    )
  }
  if (!signedIn) {
    return (
      <Suspense fallback={null}>
        <SignIn />
      </Suspense>
    )
  }
  return <Shell />
}
