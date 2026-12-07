import { describe, expect, it } from 'vitest'
import { esc, fold, workoutsIcs, type FeedWorkout } from './icsWrite'
import { parseIcs } from './ics'

const w = (extra: Partial<FeedWorkout>): FeedWorkout => ({
  id: 'w1',
  date: '2026-11-30',
  name: 'Upper body',
  kind: 'lift',
  minutes: 45,
  start_time: null,
  done: false,
  updated_at: '2026-11-28T12:00:00Z',
  ...extra,
})

describe('workouts calendar feed', () => {
  const ics = workoutsIcs(
    [w({}), w({ id: 'w2', name: 'Run, easy; then stretch', kind: 'run', minutes: 30, start_time: '23:45', done: true })],
    'America/New_York',
  )

  it('writes all-day and timed events', () => {
    expect(ics).toContain('DTSTART;VALUE=DATE:20261130')
    expect(ics).toContain('DTEND;VALUE=DATE:20261201')
    expect(ics).toContain('DTSTART;TZID=America/New_York:20261130T234500')
    expect(ics).toContain('DTEND;TZID=America/New_York:20261201T001500') // crosses midnight
    expect(ics).toContain('SUMMARY:✓ Run\\, easy\\; then stretch')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('reads back with our own calendar reader', () => {
    const { name, events } = parseIcs(ics, {
      from: new Date('2026-11-30T00:00:00Z'),
      to: new Date('2026-12-02T00:00:00Z'),
      fromDay: '2026-11-30',
      toDay: '2026-12-01',
    })
    expect(name).toBe('Workouts')
    expect(events.map((e) => e.title)).toEqual(['Upper body', '✓ Run, easy; then stretch'])
  })

  it('escapes and folds', () => {
    expect(esc('a,b;c\nd')).toBe('a\\,b\\;c\\nd')
    const long = 'SUMMARY:' + 'x'.repeat(100)
    expect(fold(long).split('\r\n ').every((l) => l.length <= 75)).toBe(true)
    expect(fold(long).replace(/\r\n /g, '')).toBe(long)
  })
})
