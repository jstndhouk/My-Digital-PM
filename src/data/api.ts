/*
  The only way components read and change data.
  Reads come from the local cache (instant). Writes are applied instantly and synced in the background.
*/
import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { fetchTable, getRows, write } from './sync'
import type { Area, BodyStat, MealSlot, Person, Project, Recipe, Review, ShoppingItem, Store, TableName, Tables, Task, Trip, TripItem, WorkoutDay, WorkoutTemplate } from './types'
import { addDays, differenceInCalendarDays, format, parseISO } from 'date-fns'
import { today } from '@/lib/dates'
import { nextOccurrence, parseRule } from '@/lib/recurrence'
import { notify } from '@/lib/toast'

const now = () => new Date().toISOString()

export const DEFAULTS: { [K in TableName]: Omit<Tables[K], 'id' | 'created_at' | 'updated_at' | 'deleted_at'> } = {
  areas: { name: '', color: '#2dd4bf', sort_order: 0 },
  people: { name: '', notes: null },
  projects: { name: '', area_id: null, status: 'active', notes: null, sort_order: 0, archived_at: null },
  stores: { name: '', sections: [], sort_order: 0 },
  tasks: {
    title: '',
    notes: null,
    area_id: null,
    project_id: null,
    parent_id: null,
    status: 'inbox',
    priority: 'none',
    blocked: false,
    blocked_reason: null,
    scheduled_for: null,
    due_date: null,
    recurrence_rule: null,
    recurrence_mode: null,
    person_id: null,
    follow_up_direction: null,
    type: 'task',
    store_id: null,
    completed_at: null,
    archived_at: null,
    sort_order: 0,
  },
  shopping_items: {
    name: '',
    store_id: null,
    section: null,
    list: 'buy',
    active: true,
    checked: false,
    checked_at: null,
    quantity: null,
    notes: null,
    sort_order: 0,
  },
  reviews: { week_of: '', step: 0, answers: {}, stats: {}, completed_at: null },
  recipes: {
    name: '',
    tags: [],
    servings: null,
    ingredients: [],
    steps: null,
    prep_minutes: null,
    cook_minutes: null,
    calories: null,
    protein: null,
    carbs: null,
    fat: null,
    prep_ahead: false,
    source_url: null,
    notes: null,
    sort_order: 0,
  },
  meal_slots: { date: '', meal: 'dinner', recipe_id: null, title: null, servings: 1, calories: null, protein: null, carbs: null, fat: null, skipped: false, sort_order: 0 },
  workout_templates: { name: '', kind: 'other', minutes: null, sort_order: 0 },
  workout_days: { date: '', template_id: null, name: '', kind: 'other', minutes: null, start_time: null, done_at: null, sort_order: 0 },
  body_stats: { date: '', weight: null, body_fat: null, lean_mass: null, muscle_mass: null, source: 'manual' },
  trips: { name: '', destination: null, start_date: null, end_date: null, notes: null, sort_order: 0 },
  trip_items: { trip_id: '', kind: 'packing', title: '', date: null, start_time: null, confirmation: null, link: null, notes: null, checked: false, sort_order: 0 },
}

// ───────────── writes ─────────────

export function create<T extends TableName>(table: T, values: Partial<Tables[T]>): Tables[T] {
  const ts = now()
  const row = {
    ...DEFAULTS[table],
    sort_order: Date.now(),
    ...values,
    id: values.id ?? crypto.randomUUID(),
    created_at: ts,
    updated_at: ts,
    deleted_at: null,
  } as unknown as Tables[T]
  if (!('sort_order' in DEFAULTS[table])) delete (row as { sort_order?: number }).sort_order
  write({ op: 'insert', table, id: row.id, row: row as unknown as Record<string, unknown> })
  return row
}

export function update<T extends TableName>(table: T, id: string, patch: Partial<Tables[T]>) {
  write({ op: 'update', table, id, patch: { ...patch, updated_at: now() } })
}

/** Move to trash (purged after 30 days). Shows an Undo toast. */
export function trash(table: TableName, id: string, label = 'Moved to trash') {
  update(table, id, { deleted_at: now() })
  notify(label, () => update(table, id, { deleted_at: null }))
}

export function restore(table: TableName, id: string) {
  update(table, id, { deleted_at: null })
}

/** Permanently delete (from the Trash view only). */
export function destroy(table: TableName, id: string) {
  write({ op: 'destroy', table, id })
}

// ───────────── task-specific actions ─────────────

/**
 * Mark a task done. If it repeats, the next copy is created straight away.
 * Returns a function that undoes everything (including removing that copy).
 */
export function completeTask(task: Task, extra: Partial<Task> = {}): () => void {
  const before = { status: task.status, completed_at: task.completed_at }
  update('tasks', task.id, { ...extra, status: 'done', completed_at: now() })
  const spawned = spawnNextOccurrence(task)
  return () => {
    update('tasks', task.id, { ...before, ...Object.fromEntries(Object.keys(extra).map((k) => [k, task[k as keyof Task]])) })
    for (const id of spawned) destroy('tasks', id)
  }
}

export function setTaskDone(task: Task, done: boolean, withUndo = true) {
  if (done) {
    const undo = completeTask(task)
    const next = task.recurrence_rule ? ' · next one added' : ''
    if (withUndo) notify(`Completed “${task.title}”${next}`, undo)
  } else {
    update('tasks', task.id, { status: task.scheduled_for ? 'up_next' : 'backlog', completed_at: null })
  }
}

/** For a repeating task: create its next occurrence (and unchecked copies of its subtasks). Returns new ids. */
function spawnNextOccurrence(task: Task): string[] {
  const rule = parseRule(task.recurrence_rule)
  if (!rule || task.parent_id) return []
  const mode = task.recurrence_mode ?? 'fixed'
  const base = task.scheduled_for ?? task.due_date
  const next = nextOccurrence(rule, mode, base, today())
  // Keep the gap between "do it" and "due" the same.
  let due: string | null = null
  if (task.due_date) {
    const gap = task.scheduled_for ? differenceInCalendarDays(parseISO(task.due_date), parseISO(task.scheduled_for)) : 0
    due = format(addDays(parseISO(next), gap), 'yyyy-MM-dd')
  }
  const copy = create('tasks', {
    title: task.title,
    notes: task.notes,
    area_id: task.area_id,
    project_id: task.project_id,
    priority: task.priority,
    person_id: task.person_id,
    follow_up_direction: task.follow_up_direction,
    type: task.type,
    store_id: task.store_id,
    recurrence_rule: task.recurrence_rule,
    recurrence_mode: task.recurrence_mode,
    scheduled_for: task.scheduled_for || !task.due_date ? next : null,
    due_date: due,
    status: 'up_next',
  })
  const ids = [copy.id]
  for (const sub of getRows('tasks').filter((t) => t.parent_id === task.id && !t.deleted_at)) {
    ids.push(create('tasks', { title: sub.title, parent_id: copy.id, area_id: sub.area_id, project_id: sub.project_id, status: 'backlog' }).id)
  }
  return ids
}

export function archiveTask(task: Task) {
  update('tasks', task.id, { archived_at: now() })
  notify('Archived', () => update('tasks', task.id, { archived_at: null }))
}

export function scheduleTask(task: Task, date: string | null) {
  const patch: Partial<Task> = { scheduled_for: date }
  if (date && (task.status === 'inbox' || task.status === 'backlog')) patch.status = 'up_next'
  update('tasks', task.id, patch)
}

// ───────────── reads ─────────────

const bySort = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order

function useAllRows<T extends TableName>(table: T): Tables[T][] {
  const { data } = useQuery({ queryKey: [table], queryFn: () => fetchTable(table) })
  return data ?? EMPTY
}
const EMPTY: never[] = []

/** Rows that aren't in the trash. */
function useLiveRows<T extends TableName>(table: T): Tables[T][] {
  const all = useAllRows(table)
  return useMemo(() => all.filter((r) => !r.deleted_at), [all])
}

export function useTrashed<T extends TableName>(table: T): Tables[T][] {
  const all = useAllRows(table)
  return useMemo(() => all.filter((r) => r.deleted_at), [all])
}

export const useAreas = (): Area[] => {
  const rows = useLiveRows('areas')
  return useMemo(() => [...rows].sort(bySort), [rows])
}
export const usePeople = (): Person[] => {
  const rows = useLiveRows('people')
  return useMemo(() => [...rows].sort((a, b) => a.name.localeCompare(b.name)), [rows])
}
export const useProjects = (): Project[] => {
  const rows = useLiveRows('projects')
  return useMemo(() => [...rows].sort(bySort), [rows])
}
export const useStores = (): Store[] => {
  const rows = useLiveRows('stores')
  return useMemo(() => [...rows].sort(bySort), [rows])
}
export const useShoppingItems = (): ShoppingItem[] => useLiveRows('shopping_items')

/** Recipes, A–Z. */
export const useRecipes = (): Recipe[] => {
  const rows = useLiveRows('recipes')
  return useMemo(() => [...rows].sort((a, b) => a.name.localeCompare(b.name)), [rows])
}

/** Every planned meal (the views filter by date). */
export const useMealSlots = (): MealSlot[] => {
  const rows = useLiveRows('meal_slots')
  return useMemo(() => [...rows].sort(bySort), [rows])
}

/** Workout templates, in your order. */
export const useWorkoutTemplates = (): WorkoutTemplate[] => {
  const rows = useLiveRows('workout_templates')
  return useMemo(() => [...rows].sort(bySort), [rows])
}

/** Every planned workout, by date then time (all-day first). */
export const useWorkoutDays = (): WorkoutDay[] => {
  const rows = useLiveRows('workout_days')
  return useMemo(
    () => [...rows].sort((a, b) => a.date.localeCompare(b.date) || (a.start_time ?? '').localeCompare(b.start_time ?? '') || a.sort_order - b.sort_order),
    [rows],
  )
}

/** Trips, soonest first; trips with no dates go last. */
export const useTrips = (): Trip[] => {
  const rows = useLiveRows('trips')
  return useMemo(() => [...rows].sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999') || bySort(a, b)), [rows])
}

/** Every trip's bookings and packing items, by date then time (undated last), then your order. */
export const useTripItems = (): TripItem[] => {
  const rows = useLiveRows('trip_items')
  return useMemo(
    () =>
      [...rows].sort(
        (a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || (a.start_time ?? '').localeCompare(b.start_time ?? '') || bySort(a, b),
      ),
    [rows],
  )
}

/** Weigh-ins, oldest first. */
export const useBodyStats = (): BodyStat[] => {
  const rows = useLiveRows('body_stats')
  return useMemo(() => [...rows].sort((a, b) => a.date.localeCompare(b.date) || a.updated_at.localeCompare(b.updated_at)), [rows])
}

/** Weekly reviews, newest week first. */
export const useReviews = (): Review[] => {
  const rows = useLiveRows('reviews')
  return useMemo(() => [...rows].sort((a, b) => b.week_of.localeCompare(a.week_of)), [rows])
}

/** All live tasks (including archived and done; views filter further). */
export const useAllTasks = (): Task[] => {
  const rows = useLiveRows('tasks')
  return useMemo(() => [...rows].sort(bySort), [rows])
}

/** Top-level, not archived. */
export const useTasks = (): Task[] => {
  const rows = useAllTasks()
  return useMemo(() => rows.filter((t) => !t.parent_id && !t.archived_at), [rows])
}

export function useTask(id: string | null | undefined): Task | undefined {
  const rows = useAllTasks()
  return useMemo(() => rows.find((t) => t.id === id), [rows, id])
}

export function useSubtasks(parentId: string | null | undefined): Task[] {
  const rows = useAllTasks()
  return useMemo(() => (parentId ? rows.filter((t) => t.parent_id === parentId) : []), [rows, parentId])
}

/** Map of parentId → [done, total] for subtask progress on cards. */
export function useSubtaskCounts(): Map<string, [number, number]> {
  const rows = useAllTasks()
  return useMemo(() => {
    const m = new Map<string, [number, number]>()
    for (const t of rows) {
      if (!t.parent_id) continue
      const c = m.get(t.parent_id) ?? [0, 0]
      c[1]++
      if (t.status === 'done') c[0]++
      m.set(t.parent_id, c)
    }
    return m
  }, [rows])
}

export function useLookup<T extends { id: string }>(rows: T[]): Map<string, T> {
  return useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows])
}

export { getRows }
