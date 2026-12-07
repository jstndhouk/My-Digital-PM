/*
  Sunday batch prep: the week's "prep ahead" recipes, longest first (start those first),
  with the total time. Ticks are kept on this device for the week.
*/
import clsx from 'clsx'
import { useMemo } from 'react'
import { useMealSlots, useRecipes } from '@/data/api'
import type { ISODate } from '@/data/types'
import { useLocalPref } from '@/lib/hooks'

const mins = (n: number) => (n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${n % 60} min` : ''}` : `${n} min`)

export function PrepList({ days }: { days: ISODate[] }) {
  const slots = useMealSlots()
  const recipes = useRecipes()
  const [done, setDone] = useLocalPref<string[]>(`cos-prep-${days[0]}`, [])

  const items = useMemo(() => {
    const week = new Set(days)
    const counts = new Map<string, number>()
    for (const s of slots) if (s.recipe_id && week.has(s.date)) counts.set(s.recipe_id, (counts.get(s.recipe_id) ?? 0) + 1)
    return recipes
      .filter((r) => r.prep_ahead && counts.has(r.id))
      .map((r) => ({ r, times: counts.get(r.id)!, total: (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0) }))
      .sort((a, b) => b.total - a.total)
  }, [slots, recipes, days])

  if (!items.length) return null
  const total = items.reduce((n, i) => n + i.total, 0)
  const left = items.filter((i) => !done.includes(i.r.id)).length

  return (
    <section className="mt-4 rounded-2xl border border-line bg-surface p-4 md:rounded-lg md:p-3">
      <div className="flex items-baseline gap-2">
        <h3 className="font-semibold">Sunday prep</h3>
        <span className="text-meta text-muted">
          {items.length} recipe{items.length === 1 ? '' : 's'}
          {total > 0 && ` · about ${mins(total)} if done one after another`}
        </span>
        {left === 0 && <span className="ml-auto text-meta text-accent">All prepped</span>}
      </div>
      <p className="mt-0.5 text-meta text-dim">Longest first, so the slow ones are cooking while you do the rest.</p>
      <ul className="mt-2 divide-y divide-line">
        {items.map(({ r, times, total: t }) => {
          const checked = done.includes(r.id)
          return (
            <li key={r.id}>
              <details className="group">
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-3 py-1.5 md:min-h-9">
                  <input
                    type="checkbox"
                    checked={checked}
                    onClick={(e) => e.stopPropagation()}
                    onChange={() => setDone(checked ? done.filter((x) => x !== r.id) : [...done, r.id])}
                    className="size-5 shrink-0 accent-[var(--color-accent)] md:size-4"
                    aria-label={`Prepped ${r.name}`}
                  />
                  <span className={clsx('min-w-0 flex-1 truncate', checked && 'text-dim line-through')}>{r.name}</span>
                  <span className="shrink-0 text-meta text-dim tabular-nums">
                    {times > 1 && `${times} meals · `}
                    {t > 0 ? mins(t) : 'no time set'}
                  </span>
                  <span className="text-dim transition-transform group-open:rotate-90">›</span>
                </summary>
                {r.steps ? (
                  <p className="pb-2 pl-8 text-[13px] whitespace-pre-wrap text-muted md:pl-7 md:text-meta">{r.steps}</p>
                ) : (
                  <p className="pb-2 pl-8 text-meta text-dim md:pl-7">No steps saved for this recipe.</p>
                )}
              </details>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
