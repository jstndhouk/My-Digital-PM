import { format } from 'date-fns'
import { nextWeek, parseDate, thisWeekend, today, tomorrow } from '@/lib/dates'
import { Panel } from './Panel'
import { IconX } from './icons'

/** Quick schedule picker (swipe left on a card). */
export function ScheduleMenu({
  title,
  heading = 'Schedule',
  current,
  onPick,
  onClose,
}: {
  title: string
  heading?: string
  current: string | null
  onPick: (date: string | null) => void
  onClose: () => void
}) {
  const opts: [string, string][] = [
    ['Today', today()],
    ['Tomorrow', tomorrow()],
    ['This weekend', thisWeekend()],
    ['Next week', nextWeek()],
  ]
  const pick = (d: string | null) => {
    onPick(d)
    onClose()
  }
  return (
    <Panel onClose={onClose} label={heading} modalOnDesktop>
      <div className="flex items-center gap-2 px-4 pt-2 pb-2">
        <div className="min-w-0 flex-1">
          <div className="text-meta text-muted uppercase">{heading}</div>
          <div className="truncate font-medium">{title}</div>
        </div>
        <button onClick={onClose} className="inline-flex size-11 items-center justify-center text-muted" aria-label="Close">
          <IconX />
        </button>
      </div>
      <div className="grid gap-1 px-3 pb-4">
        {opts.map(([label, d]) => (
          <button
            key={label}
            onClick={() => pick(d)}
            className="flex min-h-12 items-center justify-between rounded-lg px-3 text-left hover:bg-surface-3 active:bg-surface-3"
          >
            <span>{label}</span>
            <span className="text-meta text-muted">{format(parseDate(d), 'EEE MMM d')}</span>
          </button>
        ))}
        <label className="flex min-h-12 items-center justify-between rounded-lg px-3 hover:bg-surface-3">
          <span>Pick a date</span>
          <input
            type="date"
            defaultValue={current ?? ''}
            onChange={(e) => e.target.value && pick(e.target.value)}
            className="rounded border border-line bg-surface-2 px-2 py-1"
          />
        </label>
        {current && (
          <button onClick={() => pick(null)} className="min-h-12 rounded-lg px-3 text-left text-muted hover:bg-surface-3">
            Remove date
          </button>
        )}
      </div>
    </Panel>
  )
}
