// Thin stroke weather icons, same style as the app's icon set. Kept in the dashboard
// module so they only load with it.
import { sky } from './weather'

const SUN = (
  <>
    <circle cx="12" cy="12" r="4" />
    <path d="M12 2.5v2M12 19.5v2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M2.5 12h2M19.5 12h2M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
  </>
)
const MOON = <path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" />
const CLOUD = <path d="M17.5 18a4.5 4.5 0 1 0-1.4-8.8A6 6 0 0 0 4.5 11.5 3.5 3.5 0 0 0 6 18z" />
const SMALL_CLOUD = <path d="M17.5 15a4 4 0 1 0-1.2-7.8A5.2 5.2 0 0 0 6.2 9.4 3.1 3.1 0 0 0 7.5 15z" />

export function WeatherIcon({ code, isDay = true, size = 24, className }: { code: number; isDay?: boolean; size?: number; className?: string }) {
  const s = sky(code)
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {s === 'clear' && (isDay ? SUN : MOON)}
      {s === 'partly' && (
        <>
          {isDay ? (
            <g transform="translate(-3 -3) scale(.75)">{SUN}</g>
          ) : (
            <g transform="translate(-2 -2) scale(.7)">{MOON}</g>
          )}
          <path d="M18 20a4 4 0 1 0-1.2-7.8A5.2 5.2 0 0 0 6.7 14.4 3.1 3.1 0 0 0 8 20z" />
        </>
      )}
      {s === 'cloud' && CLOUD}
      {s === 'fog' && (
        <>
          {SMALL_CLOUD}
          <path d="M4 18.5h16M6.5 21.5h11" />
        </>
      )}
      {s === 'rain' && (
        <>
          {SMALL_CLOUD}
          <path d="M8.5 18l-1 2.5M12.5 18l-1 2.5M16.5 18l-1 2.5" />
        </>
      )}
      {s === 'snow' && (
        <>
          {SMALL_CLOUD}
          <path d="M8 19.5h.01M12 18.5h.01M16 19.5h.01M10 22h.01M14 22h.01" strokeWidth={2.4} />
        </>
      )}
      {s === 'storm' && (
        <>
          {SMALL_CLOUD}
          <path d="m12.5 15.5-2 3.5h3l-2 3.5" />
        </>
      )}
    </svg>
  )
}
