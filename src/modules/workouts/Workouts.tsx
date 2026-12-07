/*
  Workouts (SPEC §6.3): this week's plan and your templates. Planned workouts can also
  show in Apple Calendar through a private subscription link (Settings → Workouts).
*/
import { addDays, format } from 'date-fns'
import { useState } from 'react'
import { Button, IconButton, Page, PageHeader, SectionHeader } from '@/components/ui'
import { IconChevronLeft, IconChevronRight } from '@/components/icons'
import { parseDate, toISODate } from '@/lib/dates'
import { defaultMonday, weekDays } from '@/lib/weeks'
import { Templates } from './Templates'
import { WorkoutWeek } from './WorkoutWeek'

export default function Workouts() {
  const [monday, setMonday] = useState(() => defaultMonday(new Date()))
  const days = weekDays(monday)
  const shift = (n: number) => setMonday(toISODate(addDays(parseDate(monday), n * 7)))
  const isDefault = monday === defaultMonday(new Date())

  return (
    <Page wide>
      <div className="mx-auto max-w-6xl">
        <PageHeader title="Workouts" />
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <IconButton label="Previous week" onClick={() => shift(-1)}>
            <IconChevronLeft size={16} />
          </IconButton>
          <div className="min-w-40 text-center font-semibold tabular-nums">
            {format(parseDate(days[0]), 'MMM d')} – {format(parseDate(days[6]), 'MMM d')}
          </div>
          <IconButton label="Next week" onClick={() => shift(1)}>
            <IconChevronRight size={16} />
          </IconButton>
          {!isDefault && (
            <Button variant="ghost" onClick={() => setMonday(defaultMonday(new Date()))}>
              Back to this week
            </Button>
          )}
        </div>
        <WorkoutWeek days={days} />
        <div className="max-w-3xl">
          <SectionHeader title="Templates" />
          <Templates />
        </div>
      </div>
    </Page>
  )
}
