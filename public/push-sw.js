/* Push notification handlers, loaded into the generated service worker (vite.config.ts → workbox.importScripts). */

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { title: 'Chief of Stuff', body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'Chief of Stuff'
  event.waitUntil(
    Promise.all([
      self.registration.showNotification(title, {
        body: data.body || '',
        icon: '/pwa-192.png',
        badge: '/pwa-192.png',
        tag: data.tag || 'cos',
        data: { url: data.url || '/' },
      }),
      // Red badge on the home-screen icon (iOS 16.4+ / Chrome)
      typeof data.badge === 'number' && self.navigator.setAppBadge
        ? self.navigator.setAppBadge(data.badge).catch(() => {})
        : Promise.resolve(),
    ]),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((wins) => {
      for (const w of wins) {
        if ('focus' in w) {
          w.navigate(url).catch(() => {})
          return w.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
