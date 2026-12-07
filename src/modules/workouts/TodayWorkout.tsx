// Today's workout(s) on the Today screen, with a tick to mark done. Hidden when none.
import { useState } from 'react'
import { useWorkoutDays } from '@/data/api'
import type { WorkoutDay } from '@/data/types'
import { today } from '@/lib/dates'
import { WorkoutEditor } from './WorkoutEditor'
import { WorkoutChip } from './WorkoutWeek'

export function TodayWorkout() {
  const all = useWorkoutDays()
  const t = today()
  const list = all.filter((w) => w.date === t)
  const [editing, setEditing] = useState<WorkoutDay | null>(null)
  if (!list.length) return null
  return (
    <section className="rise mt-3">
      <h2 className="mb-1.5 px-1 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">Workout</h2>
      <div className="space-y-1.5">
        {list.map((w) => (
          <WorkoutChip key={w.id} w={w} onOpen={() => setEditing(w)} />
        ))}
      </div>
      {editing && <WorkoutEditor key={editing.id} workout={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}
