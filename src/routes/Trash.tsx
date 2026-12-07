import { differenceInCalendarDays, parseISO } from 'date-fns'
import { useMemo } from 'react'
import { destroy, restore, update, useAllTasks, useTrashed } from '@/data/api'
import type { TableName } from '@/data/types'
import { TaskList } from '@/components/TaskList'
import { Button, Empty, Page, PageHeader, Segmented } from '@/components/ui'
import { useLocalPref } from '@/lib/hooks'

const LABEL: Record<TableName, string> = {
  tasks: 'Task',
  projects: 'Project',
  shopping_items: 'Shopping item',
  people: 'Person',
  stores: 'Store',
  areas: 'Area',
  reviews: 'Weekly review',
  recipes: 'Recipe',
  meal_slots: 'Planned meal',
  workout_templates: 'Workout template',
  workout_days: 'Planned workout',
  body_stats: 'Weigh-in',
  trips: 'Trip',
  trip_items: 'Trip item',
}

export default function Trash() {
  const [tab, setTab] = useLocalPref<'archive' | 'trash'>('cos-trash-tab', 'trash')
  return (
    <Page>
      <PageHeader title="Archive & Trash" />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'trash', label: 'Trash' },
          { value: 'archive', label: 'Archived' },
        ]}
        className="mb-3 max-w-xs"
      />
      {tab === 'trash' ? <TrashList /> : <ArchiveList />}
    </Page>
  )
}

function ArchiveList() {
  const tasks = useAllTasks()
  const archived = useMemo(
    () => tasks.filter((t) => t.archived_at).sort((a, b) => b.archived_at!.localeCompare(a.archived_at!)),
    [tasks],
  )
  if (!archived.length) return <Empty>Nothing archived.</Empty>
  return (
    <>
      <p className="mb-2 text-meta text-muted">Open a task to see it; use “Unarchive” to bring it back.</p>
      {archived.map((t) => (
        <div key={t.id} className="mb-1.5 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <TaskList tasks={[t]} />
          </div>
          <Button variant="outline" onClick={() => update('tasks', t.id, { archived_at: null })}>
            Unarchive
          </Button>
        </div>
      ))}
    </>
  )
}

function TrashList() {
  const lists = {
    tasks: useTrashed('tasks'),
    projects: useTrashed('projects'),
    shopping_items: useTrashed('shopping_items'),
    people: useTrashed('people'),
    stores: useTrashed('stores'),
    areas: useTrashed('areas'),
    reviews: useTrashed('reviews'),
    recipes: useTrashed('recipes'),
    meal_slots: useTrashed('meal_slots'),
    workout_templates: useTrashed('workout_templates'),
    workout_days: useTrashed('workout_days'),
    body_stats: useTrashed('body_stats'),
    trips: useTrashed('trips'),
    trip_items: useTrashed('trip_items'),
  }
  const rows = (Object.keys(lists) as TableName[])
    .flatMap((table) =>
      lists[table].map((r) => ({
        table,
        id: r.id,
        name: 'source' in r ? `${r.weight ?? '–'} lb on ${r.date}` : 'week_of' in r ? `Week of ${r.week_of}` : 'meal' in r ? `${r.meal} on ${r.date}` : 'done_at' in r ? `${r.name} on ${r.date}` : 'title' in r ? r.title : r.name,
        deleted_at: r.deleted_at!,
      })),
    )
    .sort((a, b) => b.deleted_at.localeCompare(a.deleted_at))

  if (!rows.length) return <Empty>Trash is empty.</Empty>
  return (
    <>
      <p className="mb-2 text-meta text-muted">Items are deleted for good 30 days after being trashed.</p>
      <div className="divide-y divide-line rounded-lg border border-line bg-surface">
        {rows.map((r) => {
          const left = 30 - differenceInCalendarDays(new Date(), parseISO(r.deleted_at))
          return (
            <div key={r.table + r.id} className="flex min-h-12 items-center gap-2 px-3 py-1">
              <div className="min-w-0 flex-1">
                <div className="truncate text-card">{r.name}</div>
                <div className="text-meta text-dim">
                  {LABEL[r.table]} · {Math.max(0, left)} days left
                </div>
              </div>
              <Button variant="outline" onClick={() => restore(r.table, r.id)}>
                Restore
              </Button>
              <Button
                variant="danger"
                onClick={() => confirm(`Delete “${r.name}” forever? This can't be undone.`) && destroy(r.table, r.id)}
              >
                Delete
              </Button>
            </div>
          )
        })}
      </div>
    </>
  )
}
