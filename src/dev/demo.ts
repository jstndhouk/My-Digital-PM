/*
  Demo mode (dev server only): `npm run dev`, then open any page with `?demo`.
  Fills the cache with made-up data for screenshots. No sign-in, no saving, and every
  call to Supabase or /api is blocked, so real data can't appear and nothing is written.
  Used by scripts/screenshots.mjs. Never included in a production build.
*/
import { addDays, format, parseISO } from 'date-fns'
import { DEFAULTS } from '@/data/api'
import type { QueryClient } from '@tanstack/react-query'
import type { TableName, Tables } from '@/data/types'

let n = 0
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`

export function startDemo(queryClient: QueryClient) {
  queryClient.setDefaultOptions({ queries: { staleTime: Infinity, gcTime: Infinity, refetchOnWindowFocus: false, refetchInterval: false, retry: false } })
  blockNetwork()
  const today = format(new Date(), 'yyyy-MM-dd')
  const d = (offset: number) => format(addDays(parseISO(today), offset), 'yyyy-MM-dd')
  const ts = new Date().toISOString()
  const rows: { [K in TableName]?: Tables[K][] } = {}
  function add<T extends TableName>(table: T, values: Partial<Tables[T]>): Tables[T] {
    const row = { ...DEFAULTS[table], sort_order: n, ...values, id: values.id ?? id(), created_at: ts, updated_at: ts, deleted_at: null } as unknown as Tables[T]
    ;((rows[table] ??= []) as Tables[T][]).push(row)
    return row
  }

  // ── areas, people, projects
  const [cleaning, home, house, admin, follow] = [
    ['Cleaning', '#60a5fa'],
    ['Home', '#2dd4bf'],
    ['Household Projects', '#a78bfa'],
    ['Admin', '#fbbf24'],
    ['Follow-ups', '#f472b6'],
  ].map(([name, color], i) => add('areas', { name, color, sort_order: i + 1 }))
  const [sam, priya, jordan, marcus] = ['Sam', 'Priya', 'Jordan', 'Marcus'].map((name) => add('people', { name }))
  const garage = add('projects', { name: 'Garage clean-out', area_id: house.id, notes: 'Shelving up before the holidays' })
  const party = add('projects', { name: 'Holiday party', area_id: home.id, notes: 'Saturday the 19th' })
  const backsplash = add('projects', { name: 'Kitchen backsplash', area_id: house.id })
  add('projects', { name: 'Learn sourdough', status: 'someday' })

  // ── tasks
  const T = (title: string, v: Partial<Tables['tasks']> = {}) => add('tasks', { title, status: 'up_next', ...v })
  T('Renew car registration', { area_id: admin.id, scheduled_for: d(0), due_date: d(3), priority: 'high' })
  T('Order shelving for garage', { project_id: garage.id, area_id: house.id, scheduled_for: d(0), priority: 'med' })
  T('Send party invites', { project_id: party.id, area_id: home.id, scheduled_for: d(0), priority: 'high' })
  T('Water plants', { area_id: home.id, scheduled_for: d(0), recurrence_rule: 'FREQ=WEEKLY;INTERVAL=1;BYDAY=2,5', recurrence_mode: 'fixed' })
  T('Clean out the fridge', { area_id: cleaning.id, scheduled_for: d(0) })
  T('Pay quarterly estimated taxes', { area_id: admin.id, scheduled_for: d(-1), due_date: d(14), priority: 'med' })
  T('Send Sam the photos from Thanksgiving', { area_id: follow.id, person_id: sam.id, follow_up_direction: 'i_owe', scheduled_for: d(0) })
  T('Hear back from Priya on tile quote', { area_id: follow.id, person_id: priya.id, follow_up_direction: 'waiting_on', project_id: backsplash.id, scheduled_for: d(2) })
  T('Return Jordan’s ladder', { area_id: follow.id, person_id: jordan.id, follow_up_direction: 'i_owe', scheduled_for: d(3) })
  T('Marcus: confirm catering headcount', { area_id: follow.id, person_id: marcus.id, follow_up_direction: 'waiting_on', project_id: party.id })
  T('Pick backsplash tile', { project_id: backsplash.id, area_id: house.id, status: 'in_progress', scheduled_for: d(1), blocked: true, blocked_reason: 'Waiting on quote' })
  T('Deep clean the oven', { area_id: cleaning.id, scheduled_for: d(2) })
  T('Book dentist appointment', { area_id: admin.id, scheduled_for: d(3), priority: 'low' })
  T('Hang string lights', { project_id: party.id, area_id: home.id, scheduled_for: d(4) })
  T('Donate old bikes', { project_id: garage.id, area_id: house.id, scheduled_for: d(5) })
  T('Vacuum the car', { area_id: cleaning.id, scheduled_for: d(5) })
  T('Plan party menu', { project_id: party.id, area_id: home.id, status: 'in_progress', priority: 'med' })
  T('Sort garage into keep / donate / toss', { project_id: garage.id, area_id: house.id, status: 'in_progress' })
  T('Measure backsplash area', { project_id: backsplash.id, area_id: house.id, status: 'done', completed_at: ts })
  T('Clear gutters', { project_id: garage.id, area_id: house.id, status: 'done', completed_at: ts })
  T('Cancel unused streaming service', { area_id: admin.id, status: 'backlog' })
  T('Replace smoke detector batteries', { area_id: home.id, status: 'backlog', priority: 'med' })
  T('Organize spice drawer', { area_id: cleaning.id, status: 'backlog' })
  T('Look into a better vacuum', { status: 'inbox' })
  T('Gift ideas for Mom', { status: 'inbox' })

  // ── shopping
  const wf = add('stores', { id: '00000000-0000-4000-8000-0000000000aa', name: 'Whole Foods', sort_order: 1, sections: ['Produce', 'Bakery', 'Meat & Seafood', 'Dairy', 'Pantry', 'Frozen', 'Household'] })
  const costco = add('stores', { name: 'Costco', sort_order: 2, sections: ['Produce', 'Meat', 'Pantry', 'Household'] })
  add('stores', { name: 'Target', sort_order: 3, sections: ['Home', 'Pharmacy', 'Grocery'] })
  const S = (name: string, store: Tables['stores'], section: string, v: Partial<Tables['shopping_items']> = {}) =>
    add('shopping_items', { name, store_id: store.id, section, list: 'buy', ...v })
  S('Spinach', wf, 'Produce')
  S('Blueberries', wf, 'Produce', { quantity: '2' })
  S('Avocados', wf, 'Produce', { quantity: '4' })
  S('Sweet potatoes', wf, 'Produce')
  S('Sourdough loaf', wf, 'Bakery')
  S('Chicken thighs', wf, 'Meat & Seafood', { quantity: '2 lb' })
  S('Salmon fillets', wf, 'Meat & Seafood')
  S('Greek yogurt', wf, 'Dairy', { checked: true, checked_at: ts })
  S('Eggs', wf, 'Dairy', { quantity: '2 dozen' })
  S('Jasmine rice', wf, 'Pantry')
  S('Olive oil', wf, 'Pantry', { checked: true, checked_at: ts })
  S('Frozen berries', wf, 'Frozen')
  S('Dish soap', wf, 'Household')
  S('Coffee beans', wf, 'Pantry', { list: 'provisions', active: false })
  S('Oat milk', wf, 'Dairy', { list: 'provisions', active: false })
  S('Paper towels', costco, 'Household')
  S('Ground beef', costco, 'Meat', { quantity: '3 lb' })
  S('Cold brew', costco, 'Pantry')
  S('Fancy olive oil', wf, 'Pantry', { list: 'considering' })

  // ── recipes and this week's meal plan
  const R = (name: string, tags: string[], cal: number, p: number, c: number, f: number, v: Partial<Tables['recipes']> = {}) =>
    add('recipes', { name, tags, servings: 4, calories: cal, protein: p, carbs: c, fat: f, ...v })
  const oats = R('Protein overnight oats', ['breakfast', 'prep ahead'], 420, 35, 48, 10, { prep_ahead: true })
  const eggs = R('Egg & spinach scramble', ['breakfast'], 360, 28, 8, 22)
  const bowl = R('Chicken burrito bowl', ['lunch', 'prep ahead'], 610, 48, 62, 16, { prep_ahead: true, prep_minutes: 20, cook_minutes: 25 })
  const salad = R('Salmon grain salad', ['lunch'], 540, 38, 40, 22)
  const stir = R('Beef & broccoli stir-fry', ['dinner'], 580, 44, 50, 20, { cook_minutes: 20 })
  const sheet = R('Sheet-pan chicken & sweet potatoes', ['dinner', 'prep ahead'], 620, 50, 55, 18)
  const salmon = R('Miso-glazed salmon & rice', ['dinner'], 640, 42, 60, 22)
  const tacos = R('Turkey tacos', ['dinner'], 560, 40, 46, 20)
  const shake = R('Protein shake', ['snack'], 220, 30, 12, 4, { servings: 1 })
  const yog = R('Greek yogurt & berries', ['snack'], 200, 20, 24, 3, { servings: 1 })
  const plan: [number, Tables['recipes'][], Tables['recipes'][], Tables['recipes'][], Tables['recipes'][]][] = [
    [-1, [oats], [bowl], [stir], [shake]],
    [0, [oats], [bowl], [sheet], [shake, yog]],
    [1, [eggs], [salad], [salmon], [shake]],
    [2, [oats], [bowl], [tacos], [yog]],
    [3, [eggs], [salad], [stir], [shake]],
    [4, [oats], [bowl], [], []],
    [5, [eggs], [], [sheet], [shake]],
  ]
  for (const [off, b, l, dn, s] of plan) {
    const slot = (meal: Tables['meal_slots']['meal'], list: Tables['recipes'][]) => list.forEach((r) => add('meal_slots', { date: d(off), meal, recipe_id: r.id }))
    slot('breakfast', b)
    slot('lunch', l)
    slot('dinner', dn)
    slot('snack', s)
  }
  add('meal_slots', { date: d(4), meal: 'dinner', title: 'Pizza night out', calories: 900, protein: 40, carbs: 100, fat: 35 })
  add('meal_slots', { date: d(5), meal: 'lunch', title: 'Leftovers' })

  // ── workouts
  const W = (name: string, kind: Tables['workout_templates']['kind'], minutes: number) => add('workout_templates', { name, kind, minutes })
  const upper = W('Upper body', 'lift', 50)
  const lower = W('Lower body', 'lift', 50)
  const run = W('Easy run', 'run', 35)
  const yoga = W('Yoga', 'yoga', 30)
  const wd = (off: number, t: Tables['workout_templates'], start: string | null, done = false) =>
    add('workout_days', { date: d(off), template_id: t.id, name: t.name, kind: t.kind, minutes: t.minutes, start_time: start, done_at: done ? ts : null })
  wd(-1, upper, '07:00', true)
  wd(0, run, '17:30')
  wd(1, lower, '07:00')
  wd(3, upper, '07:00')
  wd(4, yoga, null)
  wd(5, run, '09:00')

  // ── weigh-ins (two weeks, trending down)
  for (let i = 13; i >= 0; i--) add('body_stats', { date: d(-i), weight: Math.round((186.4 - (13 - i) * 0.21 + ((i * 7) % 5) * 0.15) * 10) / 10 })

  // ── travel
  const trip = add('trips', { id: '00000000-0000-4000-8000-0000000000bb', name: 'Chicago weekend', destination: 'Chicago, IL', start_date: d(18), end_date: d(20) })
  add('trip_items', { trip_id: trip.id, kind: 'flight', title: 'Delta 1234 ATL → ORD', date: d(18), start_time: '07:45', confirmation: 'H7K2QP' })
  add('trip_items', { trip_id: trip.id, kind: 'lodging', title: 'The Hoxton, Fulton Market', date: d(18), start_time: '15:00', confirmation: '88213904' })
  add('trip_items', { trip_id: trip.id, kind: 'activity', title: 'Architecture river cruise', date: d(19), start_time: '11:00' })
  add('trip_items', { trip_id: trip.id, kind: 'flight', title: 'Delta 2210 ORD → ATL', date: d(20), start_time: '17:20', confirmation: 'H7K2QP' })
  for (const [i, x] of ['Warm jacket', 'Phone charger', 'Running shoes', 'Toiletries', 'Book'].entries())
    add('trip_items', { trip_id: trip.id, kind: 'packing', title: x, checked: i < 2 })
  add('trips', { name: 'Beach trip', destination: 'Destin, FL', start_date: d(95), end_date: d(101) })

  for (const t of Object.keys(DEFAULTS) as TableName[]) queryClient.setQueryData([t], rows[t] ?? [])

  queryClient.setQueryData(['prefs'], {
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    macro_targets: { protein: 180, carbs: 170, fat: 60 },
    calendars: [{ url: 'demo' }],
  })

  // ── kitchen dashboard: calendar, weather
  const at = (off: number, h: number, m = 0) => {
    const x = parseISO(d(off))
    x.setHours(h, m, 0, 0)
    return x.toISOString()
  }
  queryClient.setQueryData(['calendar', today], {
    calendars: [{ url: 'demo', name: 'Home', ok: true }],
    events: [
      { id: 'e0', title: 'Recycling pickup', start: d(0), end: d(1), allDay: true, calendar: 'Home' },
      { id: 'e1', title: 'Call the contractor', start: at(0, 9, 30), end: at(0, 10), allDay: false, calendar: 'Home' },
      { id: 'e2', title: 'Lunch with Sam', start: at(0, 12, 30), end: at(0, 13, 30), allDay: false, calendar: 'Home' },
      { id: 'e3', title: 'Dentist', start: at(0, 15), end: at(0, 16), allDay: false, calendar: 'Home' },
      { id: 'e4', title: 'Book club', start: at(0, 19, 30), end: at(0, 21), allDay: false, calendar: 'Home' },
      { id: 'e5', title: 'Coffee with Priya', start: at(1, 8, 30), end: at(1, 9, 30), allDay: false, calendar: 'Home' },
    ],
  })
  const place = { lat: 40.0, lon: -75.0, label: 'Home', source: 'zip' as const }
  try {
    localStorage.setItem('cos-dashboard-place', JSON.stringify(place))
  } catch {
    /* ignore */
  }
  const hours: string[] = []
  const temps: number[] = []
  const rain: number[] = []
  const codes: number[] = []
  for (let day = 0; day < 2; day++)
    for (let h = 0; h < 24; h++) {
      hours.push(`${d(day)}T${String(h).padStart(2, '0')}:00`)
      temps.push(Math.round((36 + 12 * Math.sin(((h - 7) / 24) * 2 * Math.PI)) * 10) / 10 + day * 2)
      rain.push(day === 0 && h >= 16 && h <= 20 ? [20, 45, 60, 40, 15][h - 16] : 5)
      codes.push(day === 0 && h >= 17 && h <= 19 ? 61 : h >= 8 && h <= 15 ? 2 : 1)
    }
  queryClient.setQueryData(['weather', place.lat, place.lon], {
    current: { time: `${today}T08:00`, temperature_2m: 38, weather_code: 2, is_day: 1 },
    hourly: { time: hours, temperature_2m: temps, precipitation_probability: rain, weather_code: codes },
    daily: { time: [d(0), d(1)], sunrise: [`${d(0)}T07:04`, `${d(1)}T07:05`], sunset: [`${d(0)}T16:36`, `${d(1)}T16:36`], temperature_2m_max: [48, 50], temperature_2m_min: [31, 33] },
  })
}

/** Reject every request to Supabase or the app's own /api, so nothing real is read or written. */
function blockNetwork() {
  const supa = String(import.meta.env.VITE_SUPABASE_URL ?? '')
  const real = window.fetch.bind(window)
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    if ((supa && url.startsWith(supa)) || url.includes('/api/') || url.includes('open-meteo')) return Promise.reject(new TypeError('demo: network off'))
    return real(input, init)
  }
}
