// Today's meals and workout under the Next line: all three meals in the morning, lunch
// and dinner around midday, then just dinner; the workout until it's ticked done.
// Nothing shows when nothing's planned.
import { useMealSlots, useRecipes, useWorkoutDays } from '@/data/api'
import type { Meal } from '@/data/types'
import { toISODate } from '@/lib/dates'
import { MacroSummary, useDayMacros } from '@/modules/meals/TodayMeals'
import { timeLabel } from '@/modules/workouts/kinds'

const LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snack: 'Snacks' }

export function MealsToday({ now }: { now: Date }) {
  const slots = useMealSlots()
  const recipes = useRecipes()
  const workouts = useWorkoutDays()
  const day = toISODate(now)
  const macros = useDayMacros(day)
  const h = now.getHours() + now.getMinutes() / 60
  const meals: Meal[] = h < 10.5 ? ['breakfast', 'lunch', 'dinner', 'snack'] : h < 14 ? ['lunch', 'dinner', 'snack'] : ['dinner', 'snack']

  const parts = meals
    .map((m) => {
      const names = slots
        .filter((s) => s.date === day && s.meal === m && !s.skipped)
        .map((s) => (s.recipe_id ? recipes.find((r) => r.id === s.recipe_id)?.name : s.title))
        .filter(Boolean)
      return names.length ? { m, text: names.join(' + ') } : null
    })
    .filter((x): x is { m: Meal; text: string } => Boolean(x))
  const workout = workouts
    .filter((w) => w.date === day && !w.done_at)
    .map((w) => [w.name, timeLabel(w.start_time)].filter(Boolean).join(' · '))
    .join(' + ')
  if (!parts.length && !workout) return null

  return (
    <div className="mt-[calc(1.2vh*var(--fit,1))] flex flex-wrap gap-x-5 gap-y-1 text-[length:calc(clamp(15px,1.55vw,20px)*var(--fit,1))]">
      {parts.map((p) => (
        <span key={p.m} className="min-w-0 truncate">
          <span className="text-dim">{LABEL[p.m]}:</span> <span className="text-muted">{p.text}</span>
        </span>
      ))}
      {workout && (
        <span className="min-w-0 truncate">
          <span className="text-dim">Workout:</span> <span className="text-muted">{workout}</span>
        </span>
      )}
      {macros && (
        <span className="min-w-0 basis-full truncate text-[0.85em]">
          <span className="text-dim">Today:</span> <MacroSummary date={day} />
        </span>
      )}
    </div>
  )
}
