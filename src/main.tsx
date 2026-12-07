import { QueryClientProvider } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router'
import App from './App.tsx'
import { persistOptions, queryClient } from './data/sync'
import './index.css'
import { isDesktop, startMorningNotifications } from './lib/desktop'
import { setupPWA } from './lib/pwa'
import { initTheme } from './lib/theme'
import { DEMO } from './dev/flag'

initTheme()

// Settings → Dashboard can make this device (the kitchen iPad) open straight to the dashboard.
try {
  if (location.pathname === '/' && !location.search && localStorage.getItem('cos-open-dashboard') === '1') {
    history.replaceState(null, '', '/dashboard')
  }
} catch {
  /* storage blocked: open normally */
}

// Dev-only demo mode (?demo, see src/dev/demo.ts): made-up data, nothing read or saved.
if (import.meta.env.DEV && DEMO) {
  const { startDemo } = await import('./dev/demo')
  startDemo(queryClient)
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </StrictMode>,
  )
} else {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={persistOptions}
        // Once the saved cache is loaded, send any changes that were waiting.
        onSuccess={() => void queryClient.resumePausedMutations()}
      >
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </PersistQueryClientProvider>
    </StrictMode>,
  )
}

// The Mac app bundles its files and has no service worker; it does its own 7:30 notification.
if (isDesktop) startMorningNotifications()
else if (!DEMO) setupPWA()
