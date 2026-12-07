// Demo mode switch (dev server only): open any page with `?demo`. See src/dev/demo.ts.
const KEY = 'cos-demo'

export const DEMO: boolean = (() => {
  if (!import.meta.env.DEV) return false
  try {
    if (new URLSearchParams(location.search).has('demo')) sessionStorage.setItem(KEY, '1')
    return sessionStorage.getItem(KEY) === '1'
  } catch {
    return false
  }
})()
