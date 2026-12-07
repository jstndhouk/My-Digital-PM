/*
  Plain-language capture parser (SPEC §5.1). Pure: no browser or network, so the
  /api/capture endpoint reuses it.

    call Tom fri #follow !high        → "Call Tom", scheduled Fri, Follow-ups, high
    pay rent due dec 1 #admin          → due Dec 1
    send deck owe @dana tmrw           → I owe Dana, scheduled tomorrow
    fix fence +backyard !2             → project Backyard, medium
    buy milk @kroger                   → shopping item on Kroger's Buy list

  Dates are only read at the start or end of the text (after tags are removed),
  so "Ask about Friday plans" keeps its title intact.
*/
import { addDays, format, isValid, nextMonday, parse as parseDate, parseISO } from 'date-fns'
import { describe as describeRepeat, firstOccurrence, formatRule, readRepeat, type Mode } from './recurrence'

export interface Named {
  id: string
  name: string
}

export interface CaptureContext {
  /** Local date 'yyyy-MM-dd' (passed in so the server can use the user's time zone). */
  today: string
  areas: Named[]
  projects: Named[]
  people: Named[]
  stores: Named[]
}

export type Token =
  | { kind: 'scheduled'; date: string; raw: string }
  | { kind: 'due'; date: string; raw: string }
  | { kind: 'area'; id: string; name: string; raw: string }
  | { kind: 'project'; id: string; name: string; raw: string }
  | { kind: 'priority'; value: 'low' | 'med' | 'high'; raw: string }
  | { kind: 'person'; id: string | null; name: string; direction: 'i_owe' | 'waiting_on'; raw: string }
  | { kind: 'store'; id: string; name: string; raw: string }
  | { kind: 'repeat'; rule: string; mode: Mode; label: string; raw: string }
  | { kind: 'unknown'; raw: string; reason: string }

export interface ParsedTask {
  kind: 'task'
  title: string
  scheduled_for: string | null
  due_date: string | null
  area_id: string | null
  project_id: string | null
  priority: 'none' | 'low' | 'med' | 'high'
  person: { id: string | null; name: string } | null
  follow_up_direction: 'i_owe' | 'waiting_on' | null
  recurrence_rule: string | null
  recurrence_mode: Mode | null
  tokens: Token[]
}

export interface ParsedShopping {
  kind: 'shopping'
  name: string
  store_id: string | null
  tokens: Token[]
}

export type Parsed = ParsedTask | ParsedShopping

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

/** Best match by: exact → starts with → word starts with → contains. */
export function matchName<T extends Named>(query: string, items: T[]): T | undefined {
  const q = norm(query)
  if (!q) return undefined
  return (
    items.find((i) => norm(i.name) === q) ??
    items.find((i) => norm(i.name).startsWith(q)) ??
    items.find((i) => i.name.toLowerCase().split(/[\s-]+/).some((w) => norm(w).startsWith(q))) ??
    items.find((i) => norm(i.name).includes(q))
  )
}

const WEEKDAYS: Record<string, number> = {
  sun: 0, sunday: 0,
  mon: 1, monday: 1,
  tue: 2, tues: 2, tuesday: 2,
  wed: 3, weds: 3, wednesday: 3,
  thu: 4, thur: 4, thurs: 4, thursday: 4,
  fri: 5, friday: 5,
  sat: 6, saturday: 6,
}

/**
 * Try to read a date phrase made of `words` (lowercase). Returns ISO date or null.
 * Weekdays mean the next one, counting today.
 */
export function readDate(words: string[], today: string): string | null {
  const base = parseISO(today)
  const phrase = words.join(' ')
  const iso = (d: Date) => format(d, 'yyyy-MM-dd')

  switch (phrase) {
    case 'today': case 'tod': case 'tonight':
      return today
    case 'tomorrow': case 'tmrw': case 'tmr': case 'tom':
      return iso(addDays(base, 1))
    case 'next week':
      return iso(nextMonday(base))
    case 'weekend': case 'this weekend': {
      const add = (6 - base.getDay() + 7) % 7
      return iso(addDays(base, add))
    }
  }
  let m = phrase.match(/^(?:next |this )?([a-z]+)$/)
  if (m && m[1] in WEEKDAYS) {
    let add = (WEEKDAYS[m[1]] - base.getDay() + 7) % 7
    if (phrase.startsWith('next ') && add === 0) add = 7
    return iso(addDays(base, add))
  }
  m = phrase.match(/^in (\d{1,3}) (day|days|week|weeks)$/)
  if (m) return iso(addDays(base, Number(m[1]) * (m[2].startsWith('week') ? 7 : 1)))

  // "dec 5", "december 5", "5 dec", "12/5", "12/5/2027"
  const year = base.getFullYear()
  for (const fmt of ['MMM d', 'MMMM d', 'd MMM', 'd MMMM', 'M/d', 'M/d/yyyy', 'M/d/yy']) {
    const d = parseDate(phrase, fmt, base)
    if (!isValid(d)) continue
    // Month/day without a year: if it's already passed this year, mean next year.
    if (!/y/.test(fmt) && iso(d) < today) d.setFullYear(year + 1)
    return iso(d)
  }
  return null
}

/** Find a date phrase (1–3 words, optionally preceded by "due"/"on"/"by") at the start or end of words. */
function takeDate(words: string[], today: string): { date: string; due: boolean; raw: string; rest: string[] } | null {
  const lower = words.map((w) => w.toLowerCase().replace(/[.,]$/, ''))
  const tryAt = (from: number, to: number) => {
    const d = readDate(lower.slice(from, to), today)
    return d ? { from, to, date: d } : null
  }
  // End of text, longest phrase first.
  for (let n = 3; n >= 1; n--) {
    if (words.length - n < 1) continue
    const hit = tryAt(words.length - n, words.length)
    if (hit) return finish(hit.from, hit.to, hit.date)
  }
  // Start of text.
  for (let n = 3; n >= 1; n--) {
    if (n >= words.length) continue
    const hit = tryAt(0, n)
    if (hit) return finish(0, n, hit.date)
  }
  return null

  function finish(from: number, to: number, date: string) {
    let start = from
    let due = false
    const prev = lower[from - 1]
    if (from > 0 && (prev === 'due' || prev === 'by')) {
      due = true
      start = from - 1
    } else if (from > 0 && prev === 'on') {
      start = from - 1
    }
    return {
      date,
      due,
      raw: words.slice(start, to).join(' '),
      rest: [...words.slice(0, start), ...words.slice(to)],
    }
  }
}

const PRIORITY: Record<string, 'low' | 'med' | 'high'> = {
  high: 'high', h: 'high', '3': 'high', hi: 'high',
  med: 'med', medium: 'med', m: 'med', '2': 'med',
  low: 'low', l: 'low', '1': 'low', lo: 'low',
}

export function parseCapture(input: string, ctx: CaptureContext): Parsed {
  const text = input.trim().replace(/\s+/g, ' ')
  const tokens: Token[] = []

  // ── Shopping: "buy milk @kroger" ──
  // A "buy …" line with task tags (#area, +project, !priority) is a task, e.g. "buy posts +fence !2".
  const shop = /(^|\s)[#+!]\S/.test(text) ? null : text.match(/^buy\s+(.+)$/i)
  if (shop) {
    let rest = shop[1]
    let store_id: string | null = null
    rest = rest.replace(/(^|\s)@(\S+)/g, (all, sp, word) => {
      const s = matchName(word, ctx.stores)
      if (s) {
        store_id = s.id
        tokens.push({ kind: 'store', id: s.id, name: s.name, raw: `@${word}` })
        return sp
      }
      tokens.push({ kind: 'unknown', raw: `@${word}`, reason: 'No store by that name' })
      return all
    })
    return { kind: 'shopping', name: tidy(rest), store_id, tokens }
  }

  // ── Tasks ──
  let area_id: string | null = null
  let project_id: string | null = null
  let priority: ParsedTask['priority'] = 'none'
  let person: ParsedTask['person'] = null
  let direction: ParsedTask['follow_up_direction'] = null

  const words: string[] = []
  const parts = text.split(' ')
  for (let i = 0; i < parts.length; i++) {
    const w = parts[i]
    const body = w.slice(1).replace(/[.,;:!?]+$/, '')
    if (w.length > 1 && w[0] === '#') {
      const a = matchName(body, ctx.areas)
      if (a) {
        area_id = a.id
        tokens.push({ kind: 'area', id: a.id, name: a.name, raw: w })
        continue
      }
      tokens.push({ kind: 'unknown', raw: w, reason: 'No area by that name' })
    } else if (w.length > 1 && w[0] === '+') {
      const p = matchName(body, ctx.projects)
      if (p) {
        project_id = p.id
        tokens.push({ kind: 'project', id: p.id, name: p.name, raw: w })
        continue
      }
      tokens.push({ kind: 'unknown', raw: w, reason: 'No project by that name' })
    } else if (w.length > 1 && w[0] === '!' && PRIORITY[w.slice(1).toLowerCase()]) {
      priority = PRIORITY[w.slice(1).toLowerCase()]
      tokens.push({ kind: 'priority', value: priority, raw: w })
      continue
    } else if (w.length > 1 && w[0] === '@' && body) {
      const owe = words.length > 0 && /^owe$/i.test(words[words.length - 1])
      if (owe) words.pop()
      const p = matchName(body, ctx.people)
      const name = p?.name ?? body[0].toUpperCase() + body.slice(1)
      person = { id: p?.id ?? null, name }
      direction = owe ? 'i_owe' : 'waiting_on'
      tokens.push({ kind: 'person', id: p?.id ?? null, name, direction, raw: (owe ? 'owe ' : '') + w })
      // Keep the name in the title so "call @tom" reads "Call Tom".
      words.push(name)
      continue
    }
    words.push(w)
  }

  // Repeat: "every mon", "monthly on the 1st", "every 2 weeks after done" at the end.
  let rest = words
  let recurrence_rule: string | null = null
  let recurrence_mode: Mode | null = null
  const STARTS = /^(every|daily|weekly|monthly|yearly|annually)$/i
  for (let k = Math.min(8, rest.length - 1); k >= 1; k--) {
    const from = rest.length - k
    if (!STARTS.test(rest[from])) continue
    const hit = readRepeat(rest.slice(from).map((x) => x.toLowerCase()))
    if (!hit) continue
    recurrence_rule = formatRule(hit.rule)
    recurrence_mode = hit.mode
    const raw = rest.slice(from).join(' ')
    tokens.push({ kind: 'repeat', rule: recurrence_rule, mode: hit.mode, label: describeRepeat(hit.rule, hit.mode), raw })
    rest = rest.slice(0, from)
    break
  }

  // Dates: up to two (e.g. "fri due mon").
  let scheduled_for: string | null = null
  let due_date: string | null = null
  for (let k = 0; k < 2; k++) {
    const hit = takeDate(rest, ctx.today)
    if (!hit) break
    if (hit.due ? due_date : scheduled_for) break
    if (hit.due) due_date = hit.date
    else scheduled_for = hit.date
    tokens.push({ kind: hit.due ? 'due' : 'scheduled', date: hit.date, raw: hit.raw })
    rest = hit.rest
  }

  // A repeating task with no date starts at its first slot (or today, for "after done").
  if (recurrence_rule && !scheduled_for && !due_date) {
    const rule = readRepeat(tokens.find((t) => t.kind === 'repeat')!.raw.toLowerCase().split(' '))!.rule
    scheduled_for = recurrence_mode === 'after_completion' ? ctx.today : firstOccurrence(rule, ctx.today)
  }

  return {
    kind: 'task',
    title: tidy(rest.join(' ')),
    recurrence_rule,
    recurrence_mode,
    scheduled_for,
    due_date,
    area_id,
    project_id,
    priority,
    person,
    follow_up_direction: direction,
    tokens,
  }
}

function tidy(s: string) {
  const t = s.trim().replace(/\s+/g, ' ')
  return t ? t[0].toUpperCase() + t.slice(1) : ''
}
