// Row shapes for the core tables (supabase/migrations/0001_core_schema.sql).

export type ISODate = string // 'yyyy-MM-dd'
export type ISOTime = string // timestamptz

interface Base {
  id: string
  user_id?: string
  created_at: ISOTime
  updated_at: ISOTime
  deleted_at: ISOTime | null
}

export interface Area extends Base {
  name: string
  color: string
  sort_order: number
}

export interface Person extends Base {
  name: string
  notes: string | null
}

export type ProjectStatus = 'active' | 'someday' | 'done'
export interface Project extends Base {
  name: string
  area_id: string | null
  status: ProjectStatus
  notes: string | null
  sort_order: number
  archived_at: ISOTime | null
}

export interface Store extends Base {
  name: string
  sections: string[]
  sort_order: number
}

export type TaskStatus = 'inbox' | 'backlog' | 'up_next' | 'in_progress' | 'done'
export type Priority = 'none' | 'low' | 'med' | 'high'
export type FollowUpDirection = 'i_owe' | 'waiting_on'

export interface Task extends Base {
  title: string
  notes: string | null
  area_id: string | null
  project_id: string | null
  parent_id: string | null
  status: TaskStatus
  priority: Priority
  blocked: boolean
  blocked_reason: string | null
  scheduled_for: ISODate | null
  due_date: ISODate | null
  recurrence_rule: string | null
  recurrence_mode: 'fixed' | 'after_completion' | null
  person_id: string | null
  follow_up_direction: FollowUpDirection | null
  type: 'task' | 'shopping_trip'
  store_id: string | null
  completed_at: ISOTime | null
  archived_at: ISOTime | null
  sort_order: number
}

export type ShoppingList = 'provisions' | 'buy' | 'considering'
export interface ShoppingItem extends Base {
  name: string
  store_id: string | null
  section: string | null
  list: ShoppingList
  active: boolean
  checked: boolean
  checked_at: ISOTime | null
  quantity: string | null
  notes: string | null
  sort_order: number
}

/** Weekly Review (Phase 3 module). One per week; saved as you go. */
export interface ReviewAnswers {
  went_well?: string
  got_in_way?: string
  matters_next?: string
  meals_done?: boolean
  meals_notes?: string
  workouts_done?: boolean
  workouts_notes?: string
}
export interface ReviewStats {
  completed?: number // tasks finished in the 7 days up to the review
  scheduled_next_week?: number
}
export interface Review extends Base {
  week_of: ISODate // the Sunday it's done on; plans the Mon–Sun after
  step: number
  answers: ReviewAnswers
  stats: ReviewStats
  completed_at: ISOTime | null
}

/** Meals module. Ingredients live inside the recipe. */
export interface Ingredient {
  text: string // as written: "2 lb chicken thighs"
  name: string // "chicken thighs" — used to combine and to match shopping items
  qty: number | null
  unit: string | null
}
export interface Recipe extends Base {
  name: string
  tags: string[]
  servings: number | null
  ingredients: Ingredient[]
  steps: string | null
  prep_minutes: number | null
  cook_minutes: number | null
  calories: number | null // per serving, rough
  protein: number | null
  carbs: number | null
  fat: number | null
  prep_ahead: boolean
  source_url: string | null
  notes: string | null
  sort_order: number
}
export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snack'
export interface MealSlot extends Base {
  date: ISODate
  meal: Meal
  recipe_id: string | null
  title: string | null // when there's no recipe: "Leftovers"
  servings: number // servings you eat, for macros
  // Rough macros for a typed-in meal (no recipe), e.g. eating out. Null = unknown.
  calories: number | null
  protein: number | null
  carbs: number | null
  fat: number | null
  skipped: boolean // planned but not eaten: shown struck through, counts as zero
  sort_order: number
}

/** Weigh-ins (roadmap 5.3). One per day; typed in now, from Apple Health later. */
export interface BodyStat extends Base {
  date: ISODate
  weight: number | null // lb
  body_fat: number | null // %
  lean_mass: number | null // lb
  muscle_mass: number | null // lb (copied from the scale's app)
  source: 'manual' | 'health'
}

/** Workouts module. */
export type WorkoutKind = 'run' | 'lift' | 'yoga' | 'cycle' | 'walk' | 'swim' | 'sport' | 'other'
export interface WorkoutTemplate extends Base {
  name: string
  kind: WorkoutKind
  minutes: number | null
  sort_order: number
}
export interface WorkoutDay extends Base {
  date: ISODate
  template_id: string | null
  name: string // copied from the template when planned
  kind: WorkoutKind
  minutes: number | null
  start_time: string | null // 'HH:MM' local; null = all day
  done_at: ISOTime | null
  sort_order: number
}

/** Travel module. */
export interface Trip extends Base {
  name: string
  destination: string | null
  start_date: ISODate | null
  end_date: ISODate | null
  notes: string | null
  sort_order: number
}
export type TripItemKind = 'flight' | 'lodging' | 'transport' | 'activity' | 'other' | 'packing'
export interface TripItem extends Base {
  trip_id: string
  kind: TripItemKind
  title: string
  date: ISODate | null
  start_time: string | null // 'HH:MM' local
  confirmation: string | null
  link: string | null
  notes: string | null
  checked: boolean // packing: packed
  sort_order: number
}

export interface Tables {
  areas: Area
  people: Person
  projects: Project
  stores: Store
  tasks: Task
  shopping_items: ShoppingItem
  reviews: Review
  recipes: Recipe
  meal_slots: MealSlot
  workout_templates: WorkoutTemplate
  workout_days: WorkoutDay
  body_stats: BodyStat
  trips: Trip
  trip_items: TripItem
}
export type TableName = keyof Tables
export const TABLES: TableName[] = ['areas', 'people', 'projects', 'stores', 'tasks', 'shopping_items', 'reviews', 'recipes', 'meal_slots', 'workout_templates', 'workout_days', 'body_stats', 'trips', 'trip_items']

export const STATUS_LABEL: Record<TaskStatus, string> = {
  inbox: 'Inbox',
  backlog: 'Backlog',
  up_next: 'Up next',
  in_progress: 'In progress',
  done: 'Done',
}
export const STATUSES: TaskStatus[] = ['inbox', 'backlog', 'up_next', 'in_progress', 'done']
export const PRIORITIES: Priority[] = ['none', 'low', 'med', 'high']
