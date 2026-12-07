// Small helpers for the meal plan: which week to show, slots per day, daily macros.
import type { Meal, MealSlot, Recipe } from '@/data/types'
export { defaultMonday, weekDays } from '@/lib/weeks'

export const MEALS: { key: Meal; label: string }[] = [
  { key: 'breakfast', label: 'Breakfast' },
  { key: 'lunch', label: 'Lunch' },
  { key: 'dinner', label: 'Dinner' },
  { key: 'snack', label: 'Snacks' },
]

export interface Macros {
  calories: number
  protein: number
  carbs: number
  fat: number
  known: boolean // at least one recipe had numbers
  partial: boolean // some meal that day is missing a number, so the total is rough
}

export function dayMacros(slots: MealSlot[], recipes: Map<string, Recipe>): Macros {
  const out: Macros = { calories: 0, protein: 0, carbs: 0, fat: 0, known: false, partial: false }
  for (const s of slots) {
    if (s.skipped) continue // planned but not eaten
    const r = s.recipe_id ? recipes.get(s.recipe_id) : undefined
    for (const k of ['calories', 'protein', 'carbs', 'fat'] as const) {
      // A recipe's macros are per serving; a typed-in meal's are for what you ate.
      const v = r ? (r[k] != null ? r[k]! * s.servings : null) : s.recipe_id ? null : s[k]
      if (v != null) {
        out[k] += v
        out.known = true
      } else out.partial = true
    }
  }
  return out
}

/** Daily macro targets (grams), from Settings → prefs.macro_targets. Calories follow from them. */
export interface MacroTargets {
  protein: number
  carbs: number
  fat: number
}
export const targetCalories = (t: MacroTargets) => Math.round(t.protein * 4 + t.carbs * 4 + t.fat * 9)

export type MacroKey = 'calories' | 'protein' | 'carbs' | 'fat'
export interface MacroGap {
  key: MacroKey
  value: number
  target: number
  diff: number // value − target (negative = under)
  flag: boolean // off by more than 10% in the direction that matters
}

/**
 * Each macro against its target. Protein is flagged when short; carbs, fat and calories
 * when over. Within 10% is fine either way.
 */
export function macroGaps(m: Macros, t: MacroTargets): MacroGap[] {
  const targets: Record<MacroKey, number> = { calories: targetCalories(t), protein: t.protein, carbs: t.carbs, fat: t.fat }
  return (['calories', 'protein', 'carbs', 'fat'] as const).map((key) => {
    const value = Math.round(m[key])
    const target = targets[key]
    const diff = value - target
    const off = target > 0 ? Math.abs(diff) / target > 0.1 : false
    return { key, value, target, diff, flag: off && (key === 'protein' ? diff < 0 : diff > 0) }
  })
}

/** Average of the days that have any macros (unplanned days don't drag it down). */
export function weekAverage(days: Macros[]): (Macros & { days: number }) | null {
  const known = days.filter((d) => d.known)
  if (!known.length) return null
  const avg = (k: MacroKey) => known.reduce((a, d) => a + d[k], 0) / known.length
  return {
    calories: avg('calories'),
    protein: avg('protein'),
    carbs: avg('carbs'),
    fat: avg('fat'),
    known: true,
    partial: known.some((d) => d.partial),
    days: known.length,
  }
}

export const signed = (n: number) => (n > 0 ? `+${n.toLocaleString()}` : n < 0 ? `−${Math.abs(n).toLocaleString()}` : '±0')
