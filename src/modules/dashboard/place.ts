/*
  Where the dashboard gets its weather for. Saved on this device only (the iPad in the
  kitchen doesn't move), so iOS asks for location once instead of every launch.
  Either the device's own location, or a ZIP code typed in Settings as a fallback.
*/
import { useSyncExternalStore } from 'react'

export interface Place {
  lat: number
  lon: number
  label: string
  source: 'device' | 'zip'
}

const KEY = 'cos-dashboard-place'
const listeners = new Set<() => void>()
let cached: Place | null | undefined

function read(): Place | null {
  if (cached !== undefined) return cached
  try {
    cached = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Place | null
  } catch {
    cached = null
  }
  return cached
}

export function savePlace(p: Place | null) {
  cached = p
  try {
    if (p) localStorage.setItem(KEY, JSON.stringify(p))
    else localStorage.removeItem(KEY)
  } catch {
    /* private mode: keep it in memory */
  }
  listeners.forEach((l) => l())
}

export function usePlace(): Place | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    read,
    () => null,
  )
}

/** Ask the device where it is (shows the iOS permission prompt the first time). */
export function locateDevice(): Promise<Place> {
  return new Promise((resolve, reject) => {
    if (!('geolocation' in navigator)) return reject(new Error('This device can’t share its location.'))
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        // Two decimals ≈ 1 km: plenty for weather, and kinder to privacy.
        const p: Place = {
          lat: Math.round(pos.coords.latitude * 100) / 100,
          lon: Math.round(pos.coords.longitude * 100) / 100,
          label: 'This device’s location',
          source: 'device',
        }
        savePlace(p)
        resolve(p)
      },
      (err) =>
        reject(
          new Error(
            err.code === err.PERMISSION_DENIED
              ? 'Location is turned off for this app. Add a ZIP code instead.'
              : 'Couldn’t find your location. Try again, or add a ZIP code.',
          ),
        ),
      { enableHighAccuracy: false, timeout: 15_000, maximumAge: 60 * 60 * 1000 },
    )
  })
}

/** Turn a US ZIP code into a place. */
export async function placeFromZip(zip: string): Promise<Place> {
  const z = zip.trim()
  if (!/^\d{5}$/.test(z)) throw new Error('Enter a 5-digit ZIP code.')
  const res = await fetch(`https://api.zippopotam.us/us/${z}`)
  if (!res.ok) throw new Error('That ZIP code wasn’t found.')
  const data = (await res.json()) as { places?: { 'place name': string; 'state abbreviation': string; latitude: string; longitude: string }[] }
  const hit = data.places?.[0]
  if (!hit) throw new Error('That ZIP code wasn’t found.')
  const p: Place = {
    lat: Number(hit.latitude),
    lon: Number(hit.longitude),
    label: `${hit['place name']}, ${hit['state abbreviation']} ${z}`,
    source: 'zip',
  }
  savePlace(p)
  return p
}
