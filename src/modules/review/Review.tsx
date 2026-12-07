/*
  Weekly Review: the Sunday ritual as a guided flow (SPEC §6.1). One review per week,
  saved as you go (step and answers), so you can stop and pick up on any device.
  Steps act on real tasks and projects through the normal data helpers.
*/
import { format } from 'date-fns'
import clsx from 'clsx'
import { useMemo } from 'react'
import { create, update, useReviews } from '@/data/api'
import type { Review as ReviewRow } from '@/data/types'
import { Button, Page, PageHeader } from '@/components/ui'
import { IconCheck } from '@/components/icons'
import { parseDate } from '@/lib/dates'
import { History } from './History'
import { STEPS } from './steps'
import { useWeekStats } from './StepsPlan'
import { plannedDays, reviewWeekOf } from './week'

export default function Review() {
  const reviews = useReviews()
  const weekOf = reviewWeekOf(new Date())
  const current = reviews.find((r) => r.week_of === weekOf)
  const past = reviews.filter((r) => r.week_of !== weekOf && r.completed_at)
  const days = plannedDays(weekOf)
  const range = `${format(parseDate(days[0]), 'MMM d')} – ${format(parseDate(days[6]), 'MMM d')}`

  return (
    <Page>
      <PageHeader title="Weekly review" subtitle={`Plan the week of ${range}`} />
      {!current ? (
        <Start onStart={() => create('reviews', { week_of: weekOf })} />
      ) : current.completed_at ? (
        <Finished review={current} />
      ) : (
        <Flow review={current} />
      )}
      {past.length > 0 && <History reviews={past} />}
    </Page>
  )
}

function Start({ onStart }: { onStart: () => void }) {
  return (
    <div className="rise rounded-2xl border border-line bg-surface p-5 md:rounded-lg md:p-4">
      <p className="text-muted">About 20 minutes. It saves as you go, so you can stop and come back on any device.</p>
      <ol className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {STEPS.map((s, i) => (
          <li key={s.key} className="flex items-baseline gap-2.5">
            <span className="w-4 shrink-0 text-right text-meta text-dim tabular-nums">{i + 1}</span>
            <span>{s.title}</span>
          </li>
        ))}
      </ol>
      <Button variant="primary" className="mt-5 px-5" onClick={onStart}>
        Start review
      </Button>
    </div>
  )
}

function Flow({ review }: { review: ReviewRow }) {
  const i = Math.min(review.step, STEPS.length - 1)
  const step = STEPS[i]
  const go = (n: number) => {
    update('reviews', review.id, { step: n })
    window.scrollTo({ top: 0 })
  }
  const Body = step.Body
  const last = i === STEPS.length - 1
  const stats = useWeekStats(review)

  return (
    <div>
      {/* Progress: one segment per step; tap to jump */}
      <div className="flex gap-1" role="tablist" aria-label="Review steps">
        {STEPS.map((s, n) => (
          <button
            key={s.key}
            role="tab"
            aria-selected={n === i}
            aria-label={`Step ${n + 1}: ${s.title}`}
            title={s.title}
            onClick={() => go(n)}
            className="group flex h-6 flex-1 items-center"
          >
            <span
              className={clsx(
                'h-1.5 w-full rounded-full transition-colors',
                n < i ? 'bg-accent' : n === i ? 'bg-accent/60' : 'bg-surface-3 group-hover:bg-line-strong',
              )}
            />
          </button>
        ))}
      </div>

      <div key={step.key} className="rise mt-3">
        <div className="text-meta font-semibold tracking-[0.14em] text-dim uppercase">
          Step {i + 1} of {STEPS.length}
        </div>
        <h2 className="mt-1 text-[22px] font-semibold tracking-tight md:text-lg">{step.title}</h2>
        <p className="mt-1 text-[13px] text-muted md:text-meta">{step.hint}</p>
        <div className="mt-4">
          <Body review={review} />
        </div>
      </div>

      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+84px)] z-10 mt-6 flex items-center gap-2 md:bottom-4">
        <div className="glass flex w-full items-center gap-2 rounded-2xl p-2 md:rounded-lg">
          <Button variant="ghost" disabled={i === 0} onClick={() => go(i - 1)}>
            Back
          </Button>
          <div className="ml-auto" />
          {last ? (
            <Button variant="primary" className="px-5" onClick={() => finish(review, stats)}>
              <IconCheck size={16} strokeWidth={2.6} /> Finish review
            </Button>
          ) : (
            <Button variant="primary" className="px-5" onClick={() => go(i + 1)}>
              Next: {STEPS[i + 1].title}
            </Button>
          )}
        </div>
      </div>
    </div>
  )
}

function finish(review: ReviewRow, stats: ReviewRow['stats']) {
  update('reviews', review.id, { completed_at: new Date().toISOString(), step: STEPS.length - 1, stats })
  window.scrollTo({ top: 0 })
}

function Finished({ review }: { review: ReviewRow }) {
  const done = useMemo(() => new Date(review.completed_at!), [review.completed_at])
  return (
    <div className="rise rounded-2xl border border-line bg-surface p-5 md:rounded-lg md:p-4">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-full bg-accent text-on-accent">
          <IconCheck size={18} strokeWidth={3} />
        </span>
        <div>
          <div className="font-semibold">Review done</div>
          <div className="text-meta text-muted">Finished {format(done, "EEEE 'at' h:mm a")}</div>
        </div>
        <Button variant="ghost" className="ml-auto" onClick={() => update('reviews', review.id, { completed_at: null })}>
          Reopen
        </Button>
      </div>
    </div>
  )
}
