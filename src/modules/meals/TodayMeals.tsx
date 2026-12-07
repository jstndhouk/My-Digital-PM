// Today's meals and macros against your targets: a card on the Today screen, plus the
// one-line macro summary the kitchen dashboard reuses. Hidden when nothing's planned.
import clsx from 'clsx'
import { useMemo } from 'react'
import { Link } from 'react-router'
import { useMealSlots, useRecipes } from '@/data/api'
import type { ISODate } from '@/data/types'
import { usePrefs } from '@/data/settings'
import { today } from '@/lib/dates'
import { dayMacros, macroGaps, MEALS, signed, type MacroKey } from './plan'

const SHORT: Record<MacroKey, string> = { calories: 'cal', protein: 'P', carbs: 'C', fat: 'F' }

/** The day's macros and gaps (gaps only when targets are set). Null when no meal has numbers. */
export function useDayMacros(date: ISODate) {
  const slots = useMealSlots()
  const recipes = useRecipes()
  const targets = usePrefs().data?.macro_targets ?? null
  return useMemo(() => {
    const byId = new Map(recipes.map((r) => [r.id, r]))
    const m = dayMacros(
      slots.filter((s) => s.date === date),
      byId,
    )
    if (!m.known) return null
    const gaps = targets
      ? macroGaps(m, targets)
      : (['calories', 'protein', 'carbs', 'fat'] as const).map((key) => ({ key, value: Math.round(m[key]), target: 0, diff: 0, flag: false }))
    return { partial: m.partial, gaps, hasTargets: Boolean(targets) }
  }, [slots, recipes, targets, date])
}

/** "≈1,506 cal −479 · P 168g −22 · C 120g · F 50g": amber where you're off by more than 10%. */
export function MacroSummary({ date, className }: { date: ISODate; className?: string }) {
  const d = useDayMacros(date)
  if (!d) return null
  return (
    <span className={clsx('tabular-nums', className)} title={d.partial ? 'Rough: some meals are missing macros' : undefined}>
      {d.gaps.map((g, i) => (
        <span key={g.key} className="whitespace-nowrap">
          {i > 0 && <span className="text-dim"> · </span>}
          {g.key === 'calories' ? (
            <>
              <span className="text-muted">
                {d.partial ? '≈' : ''}
                {g.value.toLocaleString()}
              </span>{' '}
              <span className="text-dim">cal</span>
            </>
          ) : (
            <>
              <span className="text-dim">{SHORT[g.key]}</span> <span className="text-muted">{g.value}g</span>
            </>
          )}
          {d.hasTargets && <span className={clsx(g.flag ? 'text-prio-med' : 'text-dim')}> {signed(g.diff)}</span>}
        </span>
      ))}
    </span>
  )
}

/** Today screen: what you're eating today and how it adds up. Tap to open the plan. */
export function TodayMeals() {
  const slots = useMealSlots()
  const recipes = useRecipes()
  const t = today()
  const rows = MEALS.map(({ key, label }) => {
    const names = slots
      .filter((s) => s.date === t && s.meal === key && !s.skipped)
      .map((s) => (s.recipe_id ? recipes.find((r) => r.id === s.recipe_id)?.name : s.title))
      .filter(Boolean)
    return names.length ? { key, label, text: names.join(' + ') } : null
  }).filter((x): x is { key: (typeof MEALS)[number]['key']; label: string; text: string } => Boolean(x))
  if (!rows.length) return null
  return (
    <section className="rise mt-3">
      <h2 className="mb-1.5 px-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Meals</h2>
      <Link
        to="/meals"
        className="shadow-press block rounded-2xl border border-line bg-surface px-3.5 py-2.5 hover:bg-surface-2 md:rounded-lg md:px-3 md:py-2"
      >
        <div className="space-y-0.5 text-[15px] md:text-[13px]">
          {rows.map((r) => (
            <div key={r.key} className="truncate">
              <span className="text-dim">{r.label}:</span> <span className="text-ink">{r.text}</span>
            </div>
          ))}
        </div>
        <MacroSummary date={t} className="mt-1.5 block text-[13px] md:text-meta" />
      </Link>
    </section>
  )
}
