// Past reviews, newest first. Tap one to read what you wrote.
import { format } from 'date-fns'
import type { Review } from '@/data/types'
import { SectionHeader } from '@/components/ui'
import { parseDate } from '@/lib/dates'
import { PROMPTS } from './StepsPlan'

export function History({ reviews }: { reviews: Review[] }) {
  return (
    <section className="mt-6">
      <SectionHeader title="Past reviews" count={reviews.length} />
      <div className="divide-y divide-line rounded-2xl border border-line bg-surface md:rounded-lg">
        {reviews.map((r) => (
          <details key={r.id} className="group px-4 py-3 md:px-3 md:py-2">
            <summary className="flex min-h-8 cursor-pointer list-none items-center gap-3">
              <span className="font-medium">{format(parseDate(r.week_of), 'MMM d, yyyy')}</span>
              <span className="text-meta text-dim">
                {r.stats.completed ?? 0} done · {r.stats.scheduled_next_week ?? 0} planned
              </span>
              <span className="ml-auto text-dim transition-transform group-open:rotate-90">›</span>
            </summary>
            <div className="mt-2 space-y-2 pb-1">
              {PROMPTS.map((p) =>
                r.answers[p.key] ? (
                  <div key={p.key}>
                    <div className="text-meta text-dim">{p.q}</div>
                    <div className="whitespace-pre-wrap">{r.answers[p.key]}</div>
                  </div>
                ) : null,
              )}
              {r.answers.meals_notes && (
                <div>
                  <div className="text-meta text-dim">Meals</div>
                  <div className="whitespace-pre-wrap">{r.answers.meals_notes}</div>
                </div>
              )}
              {r.answers.workouts_notes && (
                <div>
                  <div className="text-meta text-dim">Workouts</div>
                  <div className="whitespace-pre-wrap">{r.answers.workouts_notes}</div>
                </div>
              )}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
