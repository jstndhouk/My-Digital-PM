/*
  Settings → Food to Apple Health. The app can't write to Health itself (only native iPhone
  apps can), so an iPhone Shortcut does it: each morning it asks /api/nutrition for
  yesterday's totals, logs them with "Log Health Sample", then marks the day as sent.
  Uses a capture key from the section above.
*/
import { format, parseISO } from 'date-fns'
import { usePrefs } from '@/data/settings'
import { notify } from '@/lib/toast'

const URL_ = `${location.origin}/api/nutrition`

const STEPS: { title: string; body: string }[] = [
  {
    title: 'Get the numbers',
    body: 'Add “Get Contents of URL” with the address above. Tap the arrow, add a header: x-api-key = your capture key.',
  },
  { title: 'Check there’s something new', body: 'Add “If”: Contents of URL → next  is  log.' },
  {
    title: 'Log the four numbers (inside the If)',
    body: 'Add “Adjust Date”: Current Date, subtract 1 day. Then four “Log Health Sample” actions, each with the Adjusted Date: Dietary Energy = calories (kcal), Protein = protein (g), Carbohydrates = carbs (g), Total Fat = fat (g). Pick each value with Contents of URL → key name.',
  },
  {
    title: 'Mark it sent (still inside the If)',
    body: 'Add another “Get Contents of URL” to the same address: Method POST, Request Body JSON, key date = Contents of URL → date, plus the same x-api-key header.',
  },
  {
    title: 'Run it every morning',
    body: 'Automation tab → New → Alarm (“is stopped”) or Time of Day → Run Immediately. The first run asks to allow Health; say yes. Running twice is safe: a day is only logged once.',
  },
]

export function HealthSettings() {
  const sent = usePrefs().data?.health_nutrition_sent?.[0]
  const copy = () => navigator.clipboard.writeText(URL_).then(() => notify('Copied'))
  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-3 md:rounded-lg">
      <p className="text-meta text-muted">
        An iPhone Shortcut logs each day’s planned calories, protein, carbs and fat into Apple Health the next morning (skipped meals count as zero).
        Days changed after they’re sent stay as they were in Health.
      </p>
      <button onClick={() => void copy()} className="w-full truncate rounded-lg bg-surface-2 px-3 py-2 text-left font-mono text-[12px] text-accent">
        {URL_}
      </button>
      <ol className="space-y-2">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-2.5">
            <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-semibold text-muted tabular-nums">
              {i + 1}
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-medium text-ink">{s.title}</div>
              <div className="text-meta text-muted">{s.body}</div>
            </div>
          </li>
        ))}
      </ol>
      <p className="text-meta text-dim">{sent ? `Last day sent: ${format(parseISO(sent), 'EEE MMM d')}` : 'Nothing sent yet.'}</p>
    </div>
  )
}
