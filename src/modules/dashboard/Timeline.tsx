/*
  The day, 6 AM to 10 PM, as one line.
  Top band: daylight (sunrise to sunset is a touch lighter), a thin mint temperature line
  with a fill that fades downward, and blue rain bars (taller and stronger = more likely).
  Middle: the hour axis, with the "now" playhead; past hours are dimmed.
  Bottom: calendar events as TV-guide blocks; the next (or current) one is outlined in mint.
*/
import clsx from 'clsx'
import { useMemo } from 'react'
import { clock, nextUp, times, type CalEvent } from './calendar'
import type { Hour, Weather } from './weather'
import { END_HOUR, HOURS, START_HOUR, xPct } from './timeScale'

const label = (h: number) => (h === 12 ? '12 PM' : h < 12 ? `${h} AM` : `${h - 12} PM`)
const TICKS = Array.from({ length: HOURS / 2 + 1 }, (_, i) => START_HOUR + i * 2)

// Vertical layout, as % of the timeline's height (measured from the top).
const BAND_BOTTOM = 50 // weather band: 0 → 50%
const AXIS = 62 // the hour line
const LANE_TOP = 67 // event blocks: 67% → 100%

export function Timeline({
  now,
  weather,
  events,
  className,
}: {
  now: Date
  weather?: Weather
  events?: CalEvent[]
  className?: string
}) {
  const x = xPct(now)
  const hours = useMemo(() => todaysHours(weather?.hours ?? [], now), [weather, now])

  return (
    <section className={clsx('rise relative', className)} style={{ animationDelay: '120ms' }}>
      <div className="absolute inset-x-0 top-0" style={{ height: `${BAND_BOTTOM}%` }}>
        {weather && <Daylight sunrise={weather.sunrise} sunset={weather.sunset} />}
        {hours.length > 1 && <WeatherBand hours={hours} />}
      </div>

      {/* Hour axis */}
      <div className="absolute inset-x-0 h-px bg-line-strong/60" style={{ top: `${AXIS}%` }} />
      {TICKS.map((h) => {
        const left = ((h - START_HOUR) / HOURS) * 100
        return (
          <div key={h} className="absolute" style={{ left: `${left}%`, top: `${AXIS}%` }}>
            <div className="h-1.5 w-px -translate-x-1/2 -translate-y-full bg-line-strong/60" />
            <div
              className={clsx(
                'absolute bottom-2.5 text-[clamp(12px,1.2vw,15px)] whitespace-nowrap text-dim tabular-nums',
                h === START_HOUR ? 'left-0' : h === END_HOUR ? 'right-0' : '-translate-x-1/2',
              )}
            >
              {label(h)}
            </div>
          </div>
        )
      })}

      <div className="absolute inset-x-0 bottom-0" style={{ top: `${LANE_TOP}%` }}>
        <Events events={events ?? []} now={now} />
      </div>

      {/* Past hours fade back; the playhead marks now */}
      {x > 0 && (
        <>
          <div className="pointer-events-none absolute inset-y-0 left-0 bg-canvas/55" style={{ width: `${x}%` }} />
          <div className="absolute left-0 h-[2.5px] -translate-y-1/2 bg-accent" style={{ width: `${x}%`, top: `${AXIS}%` }} />
        </>
      )}
      {x > 0 && x < 100 && (
        <div className="pointer-events-none absolute inset-y-0" style={{ left: `${x}%` }}>
          <div className="absolute inset-y-0 w-0.5 -translate-x-1/2 bg-accent" />
          <div
            className="absolute -translate-x-1/2 -translate-y-full border-x-[8px] border-t-[11px] border-x-transparent border-t-accent"
            style={{ top: `${AXIS}%` }}
          />
        </div>
      )}
    </section>
  )
}

/** Today's hours from 6 AM to 10 PM, inclusive. */
function todaysHours(hours: Hour[], now: Date): Hour[] {
  const day = now.toDateString()
  return hours.filter((h) => h.t.toDateString() === day && h.t.getHours() >= START_HOUR && h.t.getHours() <= END_HOUR)
}

// ───────────── weather ─────────────

/** Sunrise to sunset is a little lighter; small sun markers with the times. */
function Daylight({ sunrise, sunset }: { sunrise: Date; sunset: Date }) {
  const a = xPct(sunrise)
  const b = xPct(sunset)
  const mark = (d: Date, kind: 'rise' | 'set') => {
    const p = xPct(d)
    if (p <= 0 || p >= 100) return null
    return (
      <div className="absolute inset-y-0" style={{ left: `${p}%` }}>
        <div className="absolute inset-y-0 border-l border-dashed border-prio-med/35" />
        <div
          className={clsx(
            'absolute top-0 flex items-center gap-1 text-[clamp(11px,1.05vw,13px)] whitespace-nowrap text-prio-med/80 tabular-nums',
            kind === 'rise' ? 'left-1.5' : 'right-1.5',
          )}
        >
          <SunIcon down={kind === 'set'} />
          {clock(d)}
        </div>
      </div>
    )
  }
  return (
    <>
      {b > a && <div className="absolute inset-y-0 rounded-sm bg-surface/50" style={{ left: `${a}%`, width: `${b - a}%` }} />}
      {mark(sunrise, 'rise')}
      {mark(sunset, 'set')}
    </>
  )
}

function SunIcon({ down }: { down: boolean }) {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
      <path d="M5 18a7 7 0 0 1 14 0M2 18h20M12 3v4M4.9 8.9l1.4 1.4M19.1 8.9l-1.4 1.4" />
      <path d={down ? 'm9.5 4.5 2.5 2.5 2.5-2.5' : 'm9.5 5.5 2.5-2.5 2.5 2.5'} />
    </svg>
  )
}

/** Smooth path through points (Catmull-Rom turned into Bézier curves). */
function smooth(pts: [number, number][]): string {
  let d = `M${pts[0][0]},${pts[0][1]}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] ?? p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C${c1[0]},${c1[1]} ${c2[0]},${c2[1]} ${p2[0]},${p2[1]}`
  }
  return d
}

function WeatherBand({ hours }: { hours: Hour[] }) {
  const temps = hours.map((h) => h.temp)
  const lo = Math.min(...temps)
  const hi = Math.max(...temps)
  const span = Math.max(hi - lo, 8) // flat days don't look dramatic
  const mid = (hi + lo) / 2
  // The line lives in the band's upper part (y 22–72 of 100), leaving room for labels and rain.
  const y = (t: number) => 47 - ((t - mid) / span) * 50
  const pts = hours.map((h) => [xPct(h.t) * 10, y(h.temp)] as [number, number])
  const line = smooth(pts)
  const area = `${line} L${pts.at(-1)![0]},100 L${pts[0][0]},100 Z`
  const slot = 100 / HOURS

  return (
    <>
      {/* Rain: one bar per hour, height = chance */}
      {hours.slice(0, -1).map((h) =>
        h.rain >= 10 ? (
          <div
            key={h.t.getTime()}
            className="absolute bottom-0 rounded-t-[3px] bg-linear-to-b from-rain/70 to-rain/5"
            style={{ left: `calc(${xPct(h.t)}% + ${slot * 0.18}%)`, width: `${slot * 0.64}%`, height: `${h.rain * 0.85}%` }}
          />
        ) : null,
      )}

      <svg className="absolute inset-0 size-full overflow-visible" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id="temp-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--cos-accent)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--cos-accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#temp-fill)" />
        <path d={line} fill="none" stroke="var(--cos-accent)" strokeWidth={2} strokeOpacity={0.95} vectorEffect="non-scaling-stroke" />
      </svg>

      {/* Temperatures every two hours, just above the line */}
      {hours
        .filter((h) => h.t.getHours() % 2 === 0)
        .map((h) => {
          const p = xPct(h.t)
          return (
            <div
              key={h.t.getTime()}
              className={clsx(
                'absolute -translate-y-[calc(100%+6px)] text-[clamp(12px,1.15vw,15px)] font-medium text-ink/80 tabular-nums',
                p === 0 ? 'left-0' : p === 100 ? 'right-0' : '-translate-x-1/2',
              )}
              style={{ left: p > 0 && p < 100 ? `${p}%` : undefined, top: `${y(h.temp)}%` }}
            >
              {Math.round(h.temp)}°
            </div>
          )
        })}
    </>
  )
}

// ───────────── calendar ─────────────

interface Placed {
  e: CalEvent
  left: number
  width: number
  row: number
  shared: boolean // overlaps another block, so it gets half the height
  start: Date
  end: Date
}

/** Lay events out in up to two rows so overlapping ones don't cover each other. */
function place(events: CalEvent[], now: Date): { placed: Placed[]; hidden: number } {
  const rows: number[] = [] // right edge (%) of the last block in each row
  const placed: Placed[] = []
  let hidden = 0
  const day = now.toDateString()
  for (const e of events) {
    if (e.allDay) continue
    const { start, end } = times(e)
    if (start.toDateString() !== day && end.toDateString() !== day) continue
    const left = xPct(start)
    const right = xPct(end)
    if (right <= 0 || left >= 100 || right <= left) continue
    let row = rows.findIndex((edge) => edge <= left + 0.01)
    if (row < 0) row = rows.length
    if (row > 1) {
      hidden++
      continue
    }
    rows[row] = right
    placed.push({ e, left, width: right - left, row, shared: false, start, end })
  }
  for (const a of placed) {
    a.shared = placed.some((b) => b !== a && b.left < a.left + a.width - 0.01 && a.left < b.left + b.width - 0.01)
  }
  return { placed, hidden }
}

function Events({ events, now }: { events: CalEvent[]; now: Date }) {
  const { placed, hidden } = useMemo(() => place(events, now), [events, now])
  const day = now.toDateString()
  const timed = events.filter((e) => !e.allDay && times(e).start.toDateString() === day)
  const highlight = nextUp(timed, now)?.event.id
  return (
    <>
      {placed.map((p) => {
        const isNext = p.e.id === highlight
        const half = p.shared
        return (
          <div
            key={p.e.id}
            className={clsx(
              'absolute overflow-hidden rounded-lg border px-2 py-1.5',
              isNext ? 'border-accent bg-accent-soft' : 'border-line-strong/50 bg-surface-2',
            )}
            style={{
              left: `calc(${p.left}% + 1px)`,
              width: `calc(${p.width}% - 3px)`,
              top: half ? `${p.row * 52}%` : 0,
              height: half ? '46%' : '100%',
            }}
          >
            <div
              className={clsx(
                'truncate leading-tight font-semibold',
                half ? 'text-[clamp(12px,1.15vw,15px)]' : 'text-[clamp(14px,1.35vw,17px)]',
                isNext ? 'text-ink' : 'text-ink/85',
              )}
            >
              {p.e.title}
            </div>
            <div className="truncate text-[clamp(11px,1.05vw,13px)] leading-tight text-muted tabular-nums">
              {clock(p.start)}–{clock(p.end)}
            </div>
          </div>
        )
      })}
      {hidden > 0 && (
        <div className="absolute right-0 bottom-0 rounded-full bg-surface-2 px-2 text-[12px] text-dim">+{hidden} more</div>
      )}
    </>
  )
}
