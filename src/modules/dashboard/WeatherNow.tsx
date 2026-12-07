/*
  The weather next to the clock, and the rain sentence under the date.
  The first time the dashboard opens with no place saved, it asks the device for its
  location once. If that's refused, it points to the ZIP code in Settings.
*/
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { IconCloud } from '@/components/icons'
import { locateDevice, usePlace } from './place'
import { describe, rainTip, useWeather, type Weather } from './weather'
import { WeatherIcon } from './WeatherIcon'

const SMALL = 'text-[length:calc(clamp(14px,1.4vw,18px)*var(--fit,1))]'

export function useDashboardWeather() {
  const place = usePlace()
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const tried = useRef(false)

  const ask = () => {
    setAsking(true)
    setProblem(null)
    locateDevice()
      .catch((e: Error) => setProblem(e.message))
      .finally(() => setAsking(false))
  }

  useEffect(() => {
    if (place || tried.current) return
    tried.current = true
    ask()
  }, [place])

  const q = useWeather(place)
  return { place, asking, problem, ask, weather: q.data, failed: q.isError && !q.data, updatedAt: q.dataUpdatedAt }
}

type State = ReturnType<typeof useDashboardWeather>

export function WeatherNow({ state }: { state: State }) {
  const { place, asking, problem, ask, weather, failed, updatedAt } = state
  const old = weather && Date.now() - updatedAt > 3 * 60 * 60 * 1000

  if (!weather) {
    return (
      <div className="pb-[0.6vw] text-dim">
        <div className="flex items-center gap-2">
          <IconCloud size={34} strokeWidth={1.6} />
          <span className="text-[length:calc(clamp(34px,4vw,54px)*var(--fit,1))] font-semibold tracking-[-0.03em]">–°</span>
        </div>
        {!place && problem ? (
          <div className={SMALL}>
            <button onClick={ask} className="text-muted underline decoration-line-strong underline-offset-4">
              Use location
            </button>{' '}
            or{' '}
            <Link to="/settings#dashboard" className="text-muted underline decoration-line-strong underline-offset-4">
              add a ZIP
            </Link>
          </div>
        ) : (
          <div className={SMALL}>{asking ? 'Finding your location…' : failed ? 'Weather unavailable' : 'Loading weather…'}</div>
        )}
      </div>
    )
  }

  return (
    <div className="pb-[0.6vw]">
      <div className="flex items-center gap-2.5">
        <WeatherIcon code={weather.code} isDay={weather.isDay} size={40} className="text-muted" />
        <span className="text-[length:calc(clamp(34px,4vw,54px)*var(--fit,1))] font-semibold tracking-[-0.03em] tabular-nums">{weather.temp}°</span>
      </div>
      <div className={`${SMALL} text-muted tabular-nums`}>
        {describe(weather.code)} · H {weather.high}° L {weather.low}°
      </div>
      {old && <div className="text-[length:calc(clamp(12px,1.1vw,14px)*var(--fit,1))] text-dim">Last updated {timeAgo(updatedAt)}</div>}
    </div>
  )
}

/** The rain sentence ("Rain likely from 3 pm to 6 pm. Bring a jacket."), or nothing. */
export function RainTip({ weather, now }: { weather: Weather | undefined; now: Date }) {
  if (!weather) return null
  const tip = rainTip(weather.hours, now)
  if (!tip) return null
  const wet = !/^No rain|^Dry/.test(tip)
  return (
    <div className="mt-[calc(1.4vh*var(--fit,1))] flex items-center gap-2.5 text-[length:calc(clamp(16px,1.7vw,22px)*var(--fit,1))] text-muted">
      <WeatherIcon code={wet ? 61 : 0} size={22} className={wet ? 'text-rain' : 'text-dim'} />
      <span>{tip}</span>
    </div>
  )
}

function timeAgo(t: number): string {
  const h = Math.round((Date.now() - t) / 3_600_000)
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`
}
