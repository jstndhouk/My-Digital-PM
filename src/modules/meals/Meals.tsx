/*
  Meals (SPEC §6.2): the week's plan and the recipe library. Replaces the old Fridge.
*/
import { addDays, format } from 'date-fns'
import { useState } from 'react'
import { Button, IconButton, Page, PageHeader, Segmented } from '@/components/ui'
import { IconChevronLeft, IconChevronRight } from '@/components/icons'
import { parseDate, toISODate } from '@/lib/dates'
import { useLocalPref } from '@/lib/hooks'
import { CopyLastWeek } from './CopyLastWeek'
import { GenerateList } from './GenerateList'
import { defaultMonday, weekDays } from './plan'
import { PrepList } from './PrepList'
import { RecipeList } from './RecipeList'
import { WeekPlan } from './WeekPlan'

export default function Meals() {
  const [tab, setTab] = useLocalPref<'plan' | 'recipes'>('cos-meals-tab', 'plan')
  return (
    <Page wide>
      <div className="mx-auto max-w-6xl">
        <PageHeader title="Meals" />
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'plan', label: 'Plan' },
            { value: 'recipes', label: 'Recipes' },
          ]}
          className="mb-4 max-w-xs"
        />
        {tab === 'recipes' ? <RecipeList /> : <PlanTab />}
      </div>
    </Page>
  )
}

function PlanTab() {
  const [monday, setMonday] = useState(() => defaultMonday(new Date()))
  const days = weekDays(monday)
  const shift = (n: number) => setMonday(toISODate(addDays(parseDate(monday), n * 7)))
  const isDefault = monday === defaultMonday(new Date())
  const [listing, setListing] = useState(false)

  return (
    <div>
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
        <div className="ml-auto flex gap-2">
          <CopyLastWeek days={days} />
          <Button variant="primary" onClick={() => setListing(true)}>
            Shopping list
          </Button>
        </div>
      </div>
      <WeekPlan days={days} />
      <PrepList key={days[0]} days={days} />
      {listing && <GenerateList days={days} onClose={() => setListing(false)} />}
    </div>
  )
}
