import { describe, expect, it } from 'vitest'
import { parseCapture, readDate, type CaptureContext } from './capture'

// Friday 27 Nov 2026
const ctx: CaptureContext = {
  today: '2026-11-27',
  areas: [
    { id: 'a1', name: 'Cleaning' },
    { id: 'a2', name: 'Home' },
    { id: 'a3', name: 'Household Projects' },
    { id: 'a4', name: 'Admin' },
    { id: 'a5', name: 'Follow-ups' },
  ],
  projects: [{ id: 'p1', name: 'Backyard fence' }],
  people: [{ id: 'u1', name: 'Tom' }, { id: 'u2', name: 'Payal' }],
  stores: [{ id: 's1', name: 'Kroger' }, { id: 's2', name: 'Costco' }],
}
const task = (s: string) => {
  const p = parseCapture(s, ctx)
  if (p.kind !== 'task') throw new Error('expected task')
  return p
}

describe('dates', () => {
  it('reads relative words', () => {
    expect(readDate(['today'], ctx.today)).toBe('2026-11-27')
    expect(readDate(['tmrw'], ctx.today)).toBe('2026-11-28')
    expect(readDate(['next', 'week'], ctx.today)).toBe('2026-11-30')
    expect(readDate(['in', '3', 'days'], ctx.today)).toBe('2026-11-30')
    expect(readDate(['weekend'], ctx.today)).toBe('2026-11-28')
  })
  it('reads weekdays as the next one (today counts)', () => {
    expect(readDate(['fri'], ctx.today)).toBe('2026-11-27')
    expect(readDate(['next', 'fri'], ctx.today)).toBe('2026-12-04')
    expect(readDate(['mon'], ctx.today)).toBe('2026-11-30')
  })
  it('reads month/day and rolls past dates to next year', () => {
    expect(readDate(['dec', '5'], ctx.today)).toBe('2026-12-05')
    expect(readDate(['12/5'], ctx.today)).toBe('2026-12-05')
    expect(readDate(['jan', '3'], ctx.today)).toBe('2027-01-03')
    expect(readDate(['nov', '1'], ctx.today)).toBe('2027-11-01')
  })
})

describe('tasks', () => {
  it('parses the SPEC example', () => {
    const p = task('call Tom fri #followups !high')
    expect(p.title).toBe('Call Tom')
    expect(p.scheduled_for).toBe('2026-11-27')
    expect(p.area_id).toBe('a5')
    expect(p.priority).toBe('high')
  })
  it('matches partial area names', () => {
    expect(task('paint shed #house').area_id).toBe('a3')
    expect(task('clean oven #clean').area_id).toBe('a1')
  })
  it('separates due dates from scheduled dates', () => {
    const p = task('pay rent due dec 1 #admin')
    expect(p.title).toBe('Pay rent')
    expect(p.due_date).toBe('2026-12-01')
    expect(p.scheduled_for).toBeNull()
    const q = task('draft report mon due fri')
    expect(q.scheduled_for).toBe('2026-11-30')
    expect(q.due_date).toBe('2026-11-27')
    expect(q.title).toBe('Draft report')
  })
  it('leaves dates in the middle of a title alone', () => {
    const p = task('ask about friday plans')
    expect(p.title).toBe('Ask about friday plans')
    expect(p.scheduled_for).toBeNull()
  })
  it('reads a leading date', () => {
    const p = task('tmrw call the bank')
    expect(p.scheduled_for).toBe('2026-11-28')
    expect(p.title).toBe('Call the bank')
  })
  it('handles follow-ups', () => {
    const p = task('send deck owe @payal tmrw')
    expect(p.person).toEqual({ id: 'u2', name: 'Payal' })
    expect(p.follow_up_direction).toBe('i_owe')
    expect(p.title).toBe('Send deck Payal')
    const q = task('quote for roof @mike')
    expect(q.person).toEqual({ id: null, name: 'Mike' })
    expect(q.follow_up_direction).toBe('waiting_on')
  })
  it('reads projects and numeric priority', () => {
    // "buy" + task tags is a task, not shopping
    const p = task('buy posts +backyard !2')
    expect(p.title).toBe('Buy posts')
    expect(p.project_id).toBe('p1')
    const q = task('order posts +fence !2')
    expect(q.project_id).toBe('p1')
    expect(q.priority).toBe('med')
  })
  it('keeps unknown tags in the title and flags them', () => {
    const p = task('thing #nope')
    expect(p.title).toBe('Thing #nope')
    expect(p.tokens.some((t) => t.kind === 'unknown')).toBe(true)
  })
})

describe('repeats', () => {
  it('reads a repeat at the end and starts it on the first matching day', () => {
    const p = task('take out bins every mon #home')
    expect(p.title).toBe('Take out bins')
    expect(p.recurrence_rule).toBe('FREQ=WEEKLY;INTERVAL=1;BYDAY=1')
    expect(p.recurrence_mode).toBe('fixed')
    expect(p.scheduled_for).toBe('2026-11-30')
    expect(p.area_id).toBe('a2')
  })
  it('handles "after done" and keeps an explicit date', () => {
    const p = task('change furnace filter tmrw every 3 months after done')
    expect(p.recurrence_mode).toBe('after_completion')
    expect(p.scheduled_for).toBe('2026-11-28')
    expect(p.title).toBe('Change furnace filter')
  })
  it('leaves "every" inside a title alone', () => {
    const p = task('read every chapter')
    expect(p.recurrence_rule).toBeNull()
    expect(p.title).toBe('Read every chapter')
  })
})

describe('shopping', () => {
  it('parses buy … @store', () => {
    const p = parseCapture('buy milk @kroger', ctx)
    expect(p).toMatchObject({ kind: 'shopping', name: 'Milk', store_id: 's1' })
  })
  it('works without a store', () => {
    expect(parseCapture('buy paper towels', ctx)).toMatchObject({ kind: 'shopping', name: 'Paper towels', store_id: null })
  })
})
