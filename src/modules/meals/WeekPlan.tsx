/*
  The week's meals: Mon–Sun × breakfast/lunch/dinner. A grid on the Mac, a day list on
  the phone. Each slot can hold several recipes (main + sides) or a note ("Leftovers").
  Used on the Meals page and inside the Weekly Review.
*/
import { format } from 'date-fns'
import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { create, trash, update, useMealSlots, useRecipes } from '@/data/api'
import type { ISODate, Meal, MealSlot, Recipe } from '@/data/types'
import { Panel } from '@/components/Panel'
import { Button, TextInput } from '@/components/ui'
import { setPrefs, usePrefs } from '@/data/settings'
import { notify } from '@/lib/toast'
import { IconBlock, IconPlus, IconX } from '@/components/icons'
import { parseDate, today } from '@/lib/dates'
import { dayMacros, macroGaps, MEALS, signed, targetCalories, weekAverage, type MacroKey, type Macros, type MacroTargets } from './plan'
import { RecipeEditor } from './RecipeEditor'

export function WeekPlan({ days }: { days: ISODate[] }) {
  const slots = useMealSlots()
  const recipes = useRecipes()
  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes])
  const [adding, setAdding] = useState<{ date: ISODate; meal: Meal } | null>(null)
  const [open, setOpen] = useState<Recipe | null>(null)
  const [note, setNote] = useState<MealSlot | null>(null)
  const [editTargets, setEditTargets] = useState(false)
  const targets = usePrefs().data?.macro_targets ?? null
  const t0 = today()

  const cell = (date: ISODate, meal: Meal) => slots.filter((s) => s.date === date && s.meal === meal)
  const ofDay = (date: ISODate) => slots.filter((s) => s.date === date)

  const Slot = ({ s }: { s: MealSlot }) => {
    const r = s.recipe_id ? byId.get(s.recipe_id) : undefined
    const label = r?.name ?? s.title ?? 'Deleted recipe'
    // Skipping is about what happened, so it's offered from today back, and only on a planned meal.
    const canSkip = s.date <= t0 && !(s.skipped && !s.recipe_id && s.title === 'Skipped')
    return (
      <div
        className={clsx(
          'group flex items-center gap-1 rounded-lg border px-2 py-1',
          r && !s.skipped ? 'border-line-strong/40 bg-surface-2' : 'border-dashed border-line bg-transparent',
        )}
      >
        <button
          onClick={() => (r ? setOpen(r) : !s.recipe_id && setNote(s))}
          className={clsx(
            'min-w-0 flex-1 text-left text-[14px] leading-snug md:text-meta',
            s.skipped ? 'text-dim line-through' : r ? 'text-ink' : 'text-muted italic',
          )}
        >
          {label}
          {!r && !s.skipped && s.calories != null && <span className="ml-1 text-dim not-italic tabular-nums">· ~{s.calories} cal</span>}
        </button>
        {canSkip && (
          <button
            aria-label={s.skipped ? `Ate ${label} after all` : `Skipped ${label}`}
            title={s.skipped ? 'Ate it after all' : 'Skipped: count as zero'}
            onClick={() => update('meal_slots', s.id, { skipped: !s.skipped })}
            className={clsx(
              'inline-flex size-7 shrink-0 items-center justify-center rounded hover:text-ink md:size-5',
              // On the Mac it only takes room on hover (the strike-through already says skipped),
              // so narrow columns keep the name readable.
              'md:hidden md:group-hover:inline-flex',
              s.skipped ? 'text-accent' : 'text-dim opacity-60 md:opacity-100',
            )}
          >
            <IconBlock size={13} />
          </button>
        )}
        <button
          aria-label={`Remove ${label}`}
          onClick={() => trash('meal_slots', s.id, `Removed ${label}`)}
          className={clsx(
            '-mr-1 inline-flex size-7 shrink-0 items-center justify-center rounded text-dim opacity-60 hover:text-ink md:size-5 md:opacity-0 md:group-hover:opacity-100',
          )}
        >
          <IconX size={13} />
        </button>
      </div>
    )
  }

  const AddButton = ({ date, meal }: { date: ISODate; meal: Meal }) => (
    <button
      aria-label={`Add ${meal} on ${format(parseDate(date), 'EEEE')}`}
      onClick={() => setAdding({ date, meal })}
      className="flex min-h-8 w-full items-center justify-center rounded-lg text-dim hover:bg-surface-2 hover:text-ink md:min-h-6"
    >
      <IconPlus size={14} />
    </button>
  )

  const MacroLine = ({ date, row }: { date: ISODate; row?: boolean }) => {
    const m = dayMacros(ofDay(date), byId)
    if (!m.known) return null
    return <MacroTable m={m} targets={targets} row={row} />
  }
  const avg = weekAverage(days.map((d) => dayMacros(ofDay(d), byId)))

  return (
    <>
      {/* The week at a glance: daily average against your targets */}
      <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-2xl border border-line bg-surface px-3 py-2 md:rounded-lg">
        {avg ? (
          <>
            <span className="text-[13px] text-dim md:text-meta">
              Daily average · {avg.days} planned day{avg.days === 1 ? '' : 's'}
            </span>
            <div className="w-full md:w-auto">
              <MacroTable m={avg} targets={targets} row inline />
            </div>
          </>
        ) : (
          <span className="text-[13px] text-dim md:text-meta">Plan meals with macros to see daily totals here.</span>
        )}
        <button onClick={() => setEditTargets(true)} className="ml-auto min-h-8 rounded-md px-2 text-[13px] text-muted hover:bg-surface-2 hover:text-ink md:min-h-7 md:text-meta">
          {targets ? `Targets: P ${targets.protein} · C ${targets.carbs} · F ${targets.fat}` : 'Set macro targets'}
        </button>
      </div>

      {/* Mac: grid */}
      <div className="hidden overflow-hidden rounded-lg border border-line md:block">
        <div className="grid grid-cols-[84px_repeat(7,minmax(0,1fr))] bg-surface">
          <div />
          {days.map((d) => (
            <div key={d} className={clsx('border-l border-line px-2 py-2', d === t0 && 'bg-accent-soft')}>
              <div className={clsx('text-meta font-semibold', d === t0 ? 'text-ink' : 'text-muted')}>{format(parseDate(d), 'EEE d')}</div>
              <MacroLine date={d} />
            </div>
          ))}
          {MEALS.map((m) => (
            <div key={m.key} className="contents">
              <div className="border-t border-line px-3 py-2 text-meta font-medium text-dim">{m.label}</div>
              {days.map((d) => (
                <div key={d} className="space-y-1 border-t border-l border-line p-1.5">
                  {cell(d, m.key).map((s) => (
                    <Slot key={s.id} s={s} />
                  ))}
                  <AddButton date={d} meal={m.key} />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Phone: one card per day */}
      <div className="space-y-2 md:hidden">
        {days.map((d) => (
          <section key={d} className={clsx('rounded-2xl border bg-surface p-3', d === t0 ? 'border-accent/50' : 'border-line')}>
            <h3 className="font-semibold">{format(parseDate(d), 'EEEE d')}</h3>
            <div className="mt-1 mb-1.5">
              <MacroLine date={d} row />
            </div>
            {MEALS.map((m) => (
              <div key={m.key} className="flex items-start gap-2 border-t border-line py-1.5 first-of-type:border-t-0">
                <div className="w-20 shrink-0 pt-1.5 text-[13px] text-dim">{m.label}</div>
                <div className="min-w-0 flex-1 space-y-1">
                  {cell(d, m.key).map((s) => (
                    <Slot key={s.id} s={s} />
                  ))}
                  <AddButton date={d} meal={m.key} />
                </div>
              </div>
            ))}
          </section>
        ))}
      </div>

      {adding && <SlotPicker {...adding} recipes={recipes} onClose={() => setAdding(null)} />}
      {open && <RecipeEditor key={open.id} recipe={open} onClose={() => setOpen(null)} />}
      {note && <NoteEditor key={note.id} slot={note} onClose={() => setNote(null)} />}
      {editTargets && <TargetsEditor targets={targets} onClose={() => setEditTargets(false)} />}
    </>
  )
}

/** Pick a recipe (or a quick note) for a slot. */
function SlotPicker({ date, meal, recipes, onClose }: { date: ISODate; meal: Meal; recipes: Recipe[]; onClose: () => void }) {
  const [q, setQ] = useState('')
  const needle = q.trim().toLowerCase()
  // Recipes tagged with this meal first, then everything else.
  const shown = recipes
    .filter((r) => !needle || r.name.toLowerCase().includes(needle) || r.tags.some((t) => t.includes(needle)))
    .sort((a, b) => Number(b.tags.includes(meal)) - Number(a.tags.includes(meal)))
  const add = (v: Partial<MealSlot>) => {
    create('meal_slots', { date, meal, ...v })
    onClose()
  }
  const title = `${MEALS.find((m) => m.key === meal)!.label} · ${format(parseDate(date), 'EEEE')}`

  return (
    <Panel onClose={onClose} label={title} modalOnDesktop>
      <div className="flex max-h-[70vh] flex-col p-4">
        <div className="mb-2 flex items-center">
          <div className="flex-1 font-semibold">{title}</div>
          <button onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>
        <TextInput
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search recipes, or type a note"
          onKeyDown={(e) => {
            if (e.key === 'Enter' && q.trim()) {
              e.preventDefault()
              if (shown[0] && needle) add({ recipe_id: shown[0].id })
              else add({ title: q.trim() })
            }
          }}
        />
        <div className="mt-2 flex flex-wrap gap-1.5">
          {q.trim() && (
            <button onClick={() => add({ title: q.trim() })} className="min-h-8 rounded-full border border-accent bg-accent-soft px-3 text-[13px] md:min-h-7 md:text-meta">
              Add “{q.trim()}” as a note
            </button>
          )}
          {['Leftovers', 'Eating out', 'Skipped'].map((t) => (
            <button key={t} onClick={() => add(t === 'Skipped' ? { title: t, skipped: true } : { title: t })} className="min-h-8 rounded-full border border-line bg-surface-2 px-3 text-[13px] text-muted hover:text-ink md:min-h-7 md:text-meta">
              {t}
            </button>
          ))}
        </div>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto">
          {recipes.length === 0 ? (
            <p className="text-meta text-dim">No recipes yet. Add some on the Recipes tab, or use a note.</p>
          ) : (
            <div className="divide-y divide-line rounded-lg border border-line">
              {shown.map((r) => (
                <button key={r.id} onClick={() => add({ recipe_id: r.id })} className="block w-full px-3 py-2.5 text-left hover:bg-surface-2 md:py-2">
                  <div className="truncate">{r.name}</div>
                  {r.tags.length > 0 && <div className="truncate text-meta text-dim">{r.tags.join(' · ')}</div>}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Panel>
  )
}

const MACROS = [
  { key: 'calories', label: 'Calories', unit: 'cal' },
  { key: 'protein', label: 'Protein', unit: 'g' },
  { key: 'carbs', label: 'Carbs', unit: 'g' },
  { key: 'fat', label: 'Fat', unit: 'g' },
] as const
type NoteMacro = (typeof MACROS)[number]['key']

/** A typed-in meal (eating out, leftovers…): rename it, and add rough macros if you know them. */
function NoteEditor({ slot, onClose }: { slot: MealSlot; onClose: () => void }) {
  const [title, setTitle] = useState(slot.title ?? '')
  const [vals, setVals] = useState<Record<NoteMacro, string>>(() => ({
    calories: slot.calories?.toString() ?? '',
    protein: slot.protein?.toString() ?? '',
    carbs: slot.carbs?.toString() ?? '',
    fat: slot.fat?.toString() ?? '',
  }))
  const num = (v: string) => {
    const n = Math.round(Number(v))
    return v.trim() && Number.isFinite(n) && n >= 0 ? n : null
  }
  const save = () => {
    update('meal_slots', slot.id, {
      title: title.trim() || slot.title,
      calories: num(vals.calories),
      protein: num(vals.protein),
      carbs: num(vals.carbs),
      fat: num(vals.fat),
    })
    onClose()
  }
  return (
    <Panel onClose={onClose} label="Meal" modalOnDesktop>
      <form
        className="space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
      >
        <div className="flex items-center">
          <div className="flex-1 font-semibold">
            {MEALS.find((m) => m.key === slot.meal)!.label} · {format(parseDate(slot.date), 'EEEE')}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>
        <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What you’re having" />
        <div>
          <div className="mb-1.5 text-meta text-muted">Rough macros (optional, counted in the day’s total)</div>
          <div className="grid grid-cols-4 gap-2">
            {MACROS.map((m) => (
              <label key={m.key} className="block">
                <span className="mb-1 block text-[12px] text-dim">
                  {m.label} <span className="text-dim/70">({m.unit})</span>
                </span>
                <TextInput
                  inputMode="numeric"
                  value={vals[m.key]}
                  onChange={(e) => setVals((v) => ({ ...v, [m.key]: e.target.value.replace(/[^0-9.]/g, '') }))}
                  placeholder="–"
                  className="tabular-nums"
                />
              </label>
            ))}
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary">Save</Button>
        </div>
      </form>
    </Panel>
  )
}

const SHORT: Record<MacroKey, string> = { calories: 'Cal', protein: 'P', carbs: 'C', fat: 'F' }

/**
 * A day's (or the week's average) macros: total, and the difference to your target
 * underneath when targets are set. Amber = more than 10% off in the direction that matters
 * (protein short; calories, carbs or fat over).
 */
function MacroTable({ m, targets, row, inline }: { m: Macros; targets: MacroTargets | null; row?: boolean; inline?: boolean }) {
  const gaps = targets
    ? macroGaps(m, targets)
    : (['calories', 'protein', 'carbs', 'fat'] as const).map((key) => ({ key, value: Math.round(m[key]), target: 0, diff: 0, flag: false }))
  const unit = (k: MacroKey) => (k === 'calories' ? '' : 'g')
  // "≈" in front of the total when a meal is missing numbers (e.g. eating out, calories only).
  const approx = (k: MacroKey) => (m.partial && k === 'calories' ? '≈' : '')
  const hint = m.partial ? 'Rough: some meals are missing macros' : undefined
  if (row)
    return (
      <div title={hint} className={clsx('grid grid-cols-4 gap-x-3 tabular-nums', inline ? 'text-[13px] md:text-meta' : 'text-[12px]')}>
        {gaps.map((g) => (
          <div key={g.key} className={clsx(inline && 'md:flex md:items-baseline md:gap-1.5')}>
            <div className="whitespace-nowrap">
              <span className="text-dim">{SHORT[g.key]}</span> <span className="text-ink">{approx(g.key)}{g.value.toLocaleString()}{unit(g.key)}</span>
            </div>
            {targets && <div className={clsx('whitespace-nowrap', g.flag ? 'text-prio-med' : 'text-dim')}>{signed(g.diff)}</div>}
          </div>
        ))}
      </div>
    )
  return (
    <div title={hint} className="mt-1 grid grid-cols-[auto_1fr_auto] gap-x-1.5 text-[11px] leading-[1.4] tabular-nums">
      {gaps.map((g) => (
        <div key={g.key} className="contents">
          <span className="text-dim">{SHORT[g.key]}</span>
          <span className="text-right text-muted">{approx(g.key)}{g.value.toLocaleString()}</span>
          <span className={clsx('text-right', g.flag ? 'text-prio-med' : 'text-dim')}>{targets ? signed(g.diff) : ''}</span>
        </div>
      ))}
    </div>
  )
}

/** Daily protein / carbs / fat targets (grams); calories follow from them. */
function TargetsEditor({ targets, onClose }: { targets: MacroTargets | null; onClose: () => void }) {
  const [v, setV] = useState({
    protein: targets?.protein?.toString() ?? '',
    carbs: targets?.carbs?.toString() ?? '',
    fat: targets?.fat?.toString() ?? '',
  })
  const n = (s: string) => Math.max(0, Math.round(Number(s) || 0))
  const next = { protein: n(v.protein), carbs: n(v.carbs), fat: n(v.fat) }
  const save = async (t: MacroTargets | null) => {
    try {
      await setPrefs({ macro_targets: t })
      onClose()
    } catch {
      notify('Couldn’t save targets. Check your connection.')
    }
  }
  return (
    <Panel onClose={onClose} label="Macro targets" modalOnDesktop>
      <form
        className="space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          void save(next)
        }}
      >
        <div className="flex items-center">
          <div className="flex-1 font-semibold">Daily macro targets</div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {(['protein', 'carbs', 'fat'] as const).map((k) => (
            <label key={k} className="block">
              <span className="mb-1 block text-[12px] text-dim">{k[0].toUpperCase() + k.slice(1)} (g)</span>
              <TextInput inputMode="numeric" value={v[k]} onChange={(e) => setV((x) => ({ ...x, [k]: e.target.value.replace(/[^0-9]/g, '') }))} className="tabular-nums" />
            </label>
          ))}
        </div>
        <p className="text-meta text-muted">That’s about {targetCalories(next).toLocaleString()} calories a day.</p>
        <div className="flex justify-end gap-2">
          {targets && (
            <Button type="button" variant="ghost" onClick={() => void save(null)}>
              Clear
            </Button>
          )}
          <Button variant="primary">Save</Button>
        </div>
      </form>
    </Panel>
  )
}
