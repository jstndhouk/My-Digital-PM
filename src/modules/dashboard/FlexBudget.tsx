// Flex budget on the dashboard (left column, under the day's lines): what's left this month, and the four biggest flex
// categories as thin bars with a tick for "where you'd be if spending evenly".
// Hidden until there's a snapshot for this month.
import clsx from 'clsx'
import { format } from 'date-fns'
import { budgetView, money, useBudget } from './budget'

// Styled like the weather timeline: a fill that fades in toward a small solid dot (where you are).
const FILL = {
  ok: 'from-accent/0 to-accent/55',
  ahead: 'from-prio-med/0 to-prio-med/55',
  over: 'from-prio-high/0 to-prio-high/50',
} as const
const DOT = { ok: 'bg-accent', ahead: 'bg-prio-med', over: 'bg-prio-high/85' } as const

export function FlexBudget({ now }: { now: Date }) {
  const v = budgetView(useBudget().data, now)
  if (!v) return null
  const over = v.left < 0
  return (
    <div className="mt-[calc(2.6vh*var(--fit,1))] max-w-[680px]">
      <div className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="text-[length:calc(clamp(12px,1.1vw,14px)*var(--fit,1))] font-semibold tracking-[0.14em] text-dim uppercase">Flex · {format(now, 'MMMM')}</span>
        <span className={clsx('text-[length:calc(clamp(20px,2vw,26px)*var(--fit,1))] font-medium tabular-nums', over && 'text-prio-high/85')}>
          {money(v.left)} {over ? 'over' : 'left'}
        </span>
        <span className="text-[length:calc(clamp(13px,1.2vw,15px)*var(--fit,1))] text-dim">
          of {money(v.budget)} · {v.daysLeft === 0 ? 'last day' : `${v.daysLeft} day${v.daysLeft === 1 ? '' : 's'} to go`}
        </span>
      </div>
      <ul className="mt-2 grid grid-cols-2 gap-x-[2.4vw] gap-y-2">
        {v.bars.map((b) => (
          <li key={b.name}>
            <div className="flex items-baseline gap-2 text-[length:calc(clamp(13px,1.2vw,15px)*var(--fit,1))]">
              <span className="min-w-0 flex-1 truncate text-muted">{b.name}</span>
              <span className="text-dim tabular-nums">
                <span className={b.state === 'over' ? 'text-prio-high/80' : 'text-muted'}>{money(b.spent)}</span> / {money(b.budget)}
              </span>
            </div>
            <div className="relative mt-1.5 h-[3px] rounded-full bg-line">
              <div className={clsx('h-full rounded-full bg-linear-to-r', FILL[b.state])} style={{ width: `${b.fill * 100}%` }} />
              <div
                aria-hidden
                className={clsx('absolute top-1/2 size-[7px] -translate-x-1/2 -translate-y-1/2 rounded-full', DOT[b.state])}
                style={{ left: `${b.fill * 100}%` }}
              />
              <div aria-hidden className="absolute -top-[3px] h-[9px] w-px bg-ink/35" style={{ left: `${v.pace * 100}%` }} />
            </div>
          </li>
        ))}
      </ul>
      {v.asOf && <div className="mt-1.5 text-[length:calc(clamp(12px,1.1vw,13px)*var(--fit,1))] text-dim">As of {format(v.asOf, 'EEE h:mm a')}</div>}
    </div>
  )
}
