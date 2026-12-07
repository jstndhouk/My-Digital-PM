import { registerSW } from 'virtual:pwa-register'
import { notify } from './toast'

/**
 * Install the service worker (offline + home-screen app). When a new version is deployed:
 * a "Reload" message stays up until tapped, and if you switch away from the app first,
 * it updates itself then (nothing is being typed while it's in the background).
 */
export function setupPWA() {
  if (!('serviceWorker' in navigator)) return
  let waiting = false
  const update = registerSW({
    onNeedRefresh() {
      waiting = true
      notify('A new version is ready', () => void update(true), 'Reload', Infinity)
    },
    onRegisteredSW(_url, reg) {
      addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'hidden' && waiting) void update(true)
        // Check for updates when the app comes back to the foreground.
        else if (document.visibilityState === 'visible' && reg) void reg.update()
      })
    },
  })
}
