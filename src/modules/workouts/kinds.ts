// Workout types and small display helpers.
import type { WorkoutDay, WorkoutKind, WorkoutTemplate } from '@/data/types'

export const KINDS: { value: WorkoutKind; label: string }[] = [
  { value: 'run', label: 'Run' },
  { value: 'lift', label: 'Lift' },
  { value: 'yoga', label: 'Yoga' },
  { value: 'cycle', label: 'Cycle' },
  { value: 'walk', label: 'Walk' },
  { value: 'swim', label: 'Swim' },
  { value: 'sport', label: 'Sport' },
  { value: 'other', label: 'Other' },
]
export const kindLabel = (k: WorkoutKind) => KINDS.find((x) => x.value === k)?.label ?? 'Other'

/** "6:30 am" from "06:30". */
export function timeLabel(t: string | null): string | null {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  const ap = h < 12 ? 'am' : 'pm'
  const hh = h % 12 || 12
  return m ? `${hh}:${String(m).padStart(2, '0')} ${ap}` : `${hh} ${ap}`
}

/** "Lift · 45 min · 6:30 am" */
export function workoutMeta(w: Pick<WorkoutDay, 'kind' | 'minutes'> & { start_time?: string | null }): string {
  return [kindLabel(w.kind), w.minutes ? `${w.minutes} min` : null, timeLabel(w.start_time ?? null)].filter(Boolean).join(' · ')
}

/** The fields a planned workout copies from its template. */
export const fromTemplate = (t: WorkoutTemplate) => ({ template_id: t.id, name: t.name, kind: t.kind, minutes: t.minutes })
