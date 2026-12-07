/*
  Weather from Open-Meteo (free, no key). Fetched every 30 minutes and kept in the
  saved query cache, so the dashboard opens with the last forecast even offline.
  The timeline (step 5) uses the hourly numbers; the top of the screen uses the rest.
*/
import { useQuery } from '@tanstack/react-query'
import type { Place } from './place'

interface Raw {
  current: { time: string; temperature_2m: number; weather_code: number; is_day: number }
  hourly: { time: string[]; temperature_2m: number[]; precipitation_probability: number[]; weather_code: number[] }
  daily: { time: string[]; sunrise: string[]; sunset: string[]; temperature_2m_max: number[]; temperature_2m_min: number[] }
}

export interface Hour {
  t: Date
  temp: number
  rain: number // chance of precipitation, 0–100
  code: number
}

export interface Weather {
  temp: number
  code: number
  isDay: boolean
  high: number
  low: number
  sunrise: Date
  sunset: Date
  hours: Hour[] // today and tomorrow, hourly
}

const HALF_HOUR = 30 * 60 * 1000

async function fetchWeather(lat: number, lon: number): Promise<Raw> {
  const q = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,weather_code,is_day',
    hourly: 'temperature_2m,precipitation_probability,weather_code',
    daily: 'sunrise,sunset,temperature_2m_max,temperature_2m_min',
    temperature_unit: 'fahrenheit',
    timezone: 'auto',
    forecast_days: '2',
  })
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`)
  if (!res.ok) throw new Error(`Weather unavailable (${res.status})`)
  return (await res.json()) as Raw
}

// Open-Meteo times are local to the place and have no offset ("2026-11-28T14:00"),
// which the browser reads as local time. The iPad is in the same place, so that's right.
function parse(raw: Raw): Weather {
  const h = raw.hourly
  const d = raw.daily
  return {
    temp: Math.round(raw.current.temperature_2m),
    code: raw.current.weather_code,
    isDay: raw.current.is_day === 1,
    high: Math.round(d.temperature_2m_max[0]),
    low: Math.round(d.temperature_2m_min[0]),
    sunrise: new Date(d.sunrise[0]),
    sunset: new Date(d.sunset[0]),
    hours: h.time.map((t, i) => ({
      t: new Date(t),
      temp: h.temperature_2m[i],
      rain: h.precipitation_probability[i] ?? 0,
      code: h.weather_code[i],
    })),
  }
}

export function useWeather(place: Place | null) {
  return useQuery({
    queryKey: ['weather', place?.lat, place?.lon],
    queryFn: () => fetchWeather(place!.lat, place!.lon),
    enabled: Boolean(place),
    staleTime: HALF_HOUR,
    refetchInterval: HALF_HOUR,
    select: parse,
  })
}

// ───────────── words ─────────────

/** A short name for a WMO weather code. */
export function describe(code: number): string {
  if (code === 0) return 'Clear'
  if (code <= 2) return 'Partly cloudy'
  if (code === 3) return 'Cloudy'
  if (code <= 48) return 'Fog'
  if (code <= 57) return 'Drizzle'
  if (code <= 67) return 'Rain'
  if (code <= 77) return 'Snow'
  if (code <= 82) return 'Showers'
  if (code <= 86) return 'Snow showers'
  return 'Thunderstorms'
}

export type Sky = 'clear' | 'partly' | 'cloud' | 'fog' | 'rain' | 'snow' | 'storm'
export function sky(code: number): Sky {
  if (code === 0) return 'clear'
  if (code <= 2) return 'partly'
  if (code === 3) return 'cloud'
  if (code <= 48) return 'fog'
  if (code <= 67 || (code >= 80 && code <= 82)) return 'rain'
  if (code <= 86) return 'snow'
  return 'storm'
}

const isSnow = (code: number) => (code >= 71 && code <= 77) || code === 85 || code === 86
const WET = 50 // % chance at which we call it "likely"
const MAYBE = 30

function hourWord(d: Date): string {
  const h = d.getHours()
  if (h === 0) return 'midnight'
  if (h === 12) return 'noon'
  return h < 12 ? `${h} am` : `${h - 12} pm`
}

/**
 * One line about rain for the rest of the day (6 AM–10 PM), e.g.
 * "Rain likely from 3 pm to 6 pm. Bring a jacket." After 10 PM it talks about tomorrow.
 */
export function rainTip(hours: Hour[], now: Date): string {
  const late = now.getHours() >= 22
  const day = new Date(now)
  if (late) day.setDate(day.getDate() + 1)
  const sameDay = (d: Date) => d.toDateString() === day.toDateString()
  const fromHour = late ? 6 : Math.max(6, now.getHours())
  const window = hours.filter((h) => sameDay(h.t) && h.t.getHours() >= fromHour && h.t.getHours() <= 22)
  const when = late ? ' tomorrow' : ''
  if (window.length === 0) return ''

  const start = window.findIndex((h) => h.rain >= WET)
  if (start < 0) {
    const peak = window.reduce((a, b) => (b.rain > a.rain ? b : a))
    if (peak.rain >= MAYBE) return `A small chance of ${isSnow(peak.code) ? 'snow' : 'rain'} around ${hourWord(peak.t)}.`
    return late ? 'Dry tomorrow.' : 'No rain expected today.'
  }
  let end = start
  while (end + 1 < window.length && window[end + 1].rain >= WET) end++
  const kind = window.slice(start, end + 1).some((h) => isSnow(h.code)) ? 'Snow' : 'Rain'
  const gear = kind === 'Snow' ? 'Dress warm.' : 'Bring a jacket.'
  const toEnd = end === window.length - 1
  const stop = new Date(window[end].t.getTime() + 60 * 60 * 1000)

  if (start === 0 && !late) {
    return toEnd ? `${kind} on and off all day. ${gear}` : `${kind} until about ${hourWord(stop)}.`
  }
  const from = hourWord(window[start].t)
  if (toEnd) return `${kind} likely${when} from ${from} on. ${gear}`
  return `${kind} likely${when} from ${from} to ${hourWord(stop)}. ${gear}`
}
