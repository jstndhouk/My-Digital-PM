// The Sunday card on Today: "Weekly review", until this week's review is finished.
import { Link } from 'react-router'
import { useReviews } from '@/data/api'
import { IconChevronRight, IconReview } from '@/components/icons'
import { toISODate } from '@/lib/dates'

const STEP_COUNT = 8

export function ReviewNudge() {
  const reviews = useReviews()
  const now = new Date()
  if (now.getDay() !== 0) return null
  const r = reviews.find((x) => x.week_of === toISODate(now))
  if (r?.completed_at) return null

  return (
    <Link
      to="/review"
      className="rise mt-3 flex items-center gap-3 rounded-2xl border border-accent/40 bg-accent-soft px-4 py-3.5 shadow-press md:rounded-lg md:py-2.5"
    >
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-accent text-on-accent md:size-8">
        <IconReview size={18} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Weekly review</span>
        <span className="block text-[13px] text-muted md:text-meta">
          {r ? `Pick up at step ${Math.min(r.step, STEP_COUNT - 1) + 1} of ${STEP_COUNT}` : 'About 20 minutes to reset for the week'}
        </span>
      </span>
      <span className="flex items-center gap-1 text-[13px] font-medium text-ink md:text-meta">
        {r ? 'Continue' : 'Start'} <IconChevronRight size={14} />
      </span>
    </Link>
  )
}
