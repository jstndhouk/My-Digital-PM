import { addDays } from 'date-fns'
import { create, destroy, useMealSlots } from '@/data/api'
import { Button } from '@/components/ui'
import { parseDate, toISODate } from '@/lib/dates'
import { notify } from '@/lib/toast'

/** Repeat last week's plan onto this week (adds; Undo removes what was added). */
export function CopyLastWeek({ days }: { days: string[] }) {
  const slots = useMealSlots()
  const prev = new Set(days.map((d) => toISODate(addDays(parseDate(d), -7))))
  // A skipped recipe is copied as planned; a bare "Skipped" note isn't copied at all.
  const source = slots.filter((s) => prev.has(s.date) && !(s.skipped && !s.recipe_id))
  if (!source.length) return null
  return (
    <Button
      variant="outline"
      onClick={() => {
        const made = source.map((s) =>
          create('meal_slots', {
            date: toISODate(addDays(parseDate(s.date), 7)),
            meal: s.meal,
            recipe_id: s.recipe_id,
            title: s.title,
            servings: s.servings,
            calories: s.calories,
            protein: s.protein,
            carbs: s.carbs,
            fat: s.fat,
          }),
        )
        notify(`Copied ${made.length} meal${made.length === 1 ? '' : 's'} from last week`, () => made.forEach((m) => destroy('meal_slots', m.id)))
      }}
    >
      Copy last week
    </Button>
  )
}
