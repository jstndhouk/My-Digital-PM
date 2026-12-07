import { describe as group, expect, it } from 'vitest'
import { describe, firstOccurrence, formatRule, nextOccurrence, parseRule, readRepeat } from './recurrence'

const r = (s: string) => readRepeat(s.split(' '))
// Friday 27 Nov 2026
const FRI = '2026-11-27'

group('reading repeat phrases', () => {
  it('understands common phrases', () => {
    expect(r('every day')).toEqual({ rule: { freq: 'DAILY', interval: 1 }, mode: 'fixed' })
    expect(r('daily')?.rule.freq).toBe('DAILY')
    expect(r('every weekday')?.rule).toEqual({ freq: 'WEEKLY', interval: 1, byDay: [1, 2, 3, 4, 5] })
    expect(r('every mon')?.rule).toEqual({ freq: 'WEEKLY', interval: 1, byDay: [1] })
    expect(r('every mon and thu')?.rule.byDay).toEqual([1, 4])
    expect(r('every 2 weeks')?.rule).toEqual({ freq: 'WEEKLY', interval: 2 })
    expect(r('every other week')?.rule.interval).toBe(2)
    expect(r('every 2 weeks on fri')?.rule).toEqual({ freq: 'WEEKLY', interval: 2, byDay: [5] })
    expect(r('monthly on the 1st')?.rule).toEqual({ freq: 'MONTHLY', interval: 1, byMonthDay: 1 })
    expect(r('every 15th')?.rule).toEqual({ freq: 'MONTHLY', interval: 1, byMonthDay: 15 })
    expect(r('every 3 months')?.rule).toEqual({ freq: 'MONTHLY', interval: 3 })
    expect(r('yearly')?.rule.freq).toBe('YEARLY')
  })
  it('reads "after done"', () => {
    expect(r('every 2 weeks after done')).toEqual({ rule: { freq: 'WEEKLY', interval: 2 }, mode: 'after_completion' })
  })
  it('rejects non-phrases', () => {
    expect(r('every time')).toBeNull()
    expect(r('every')).toBeNull()
    expect(r('call tom')).toBeNull()
  })
})

group('storage and labels', () => {
  it('round-trips', () => {
    const rule = { freq: 'WEEKLY' as const, interval: 1, byDay: [4, 1] }
    expect(parseRule(formatRule(rule))).toEqual({ freq: 'WEEKLY', interval: 1, byDay: [1, 4] })
  })
  it('describes', () => {
    expect(describe(r('every mon and thu')!.rule)).toBe('Every Monday and Thursday')
    expect(describe(r('every weekday')!.rule)).toBe('Every weekday')
    expect(describe(r('monthly on the 1st')!.rule)).toBe('Monthly on the 1st')
    expect(describe(r('every 2 weeks')!.rule, 'after_completion')).toBe('Every 2 weeks after done')
  })
})

group('next dates', () => {
  it('fixed weekly on a day', () => {
    const rule = r('every mon')!.rule
    expect(nextOccurrence(rule, 'fixed', '2026-11-23', FRI)).toBe('2026-11-30') // done late → next Monday
    expect(nextOccurrence(rule, 'fixed', '2026-11-30', FRI)).toBe('2026-12-07') // done early → the Monday after
  })
  it('fixed every 2 weeks on a day keeps the rhythm', () => {
    const rule = r('every 2 weeks on mon')!.rule
    expect(nextOccurrence(rule, 'fixed', '2026-11-23', '2026-11-23')).toBe('2026-12-07')
  })
  it('fixed monthly on a day clamps short months', () => {
    const rule = r('monthly on the 31st')!.rule
    expect(nextOccurrence(rule, 'fixed', '2027-01-31', '2027-01-31')).toBe('2027-02-28')
  })
  it('fixed simple interval skips past today when overdue', () => {
    const rule = r('every 3 days')!.rule
    expect(nextOccurrence(rule, 'fixed', '2026-11-20', FRI)).toBe('2026-11-29')
  })
  it('after completion counts from today', () => {
    expect(nextOccurrence(r('every 2 weeks')!.rule, 'after_completion', '2026-10-01', FRI)).toBe('2026-12-11')
  })
  it('first occurrence finds the next matching day', () => {
    expect(firstOccurrence(r('every mon')!.rule, FRI)).toBe('2026-11-30')
    expect(firstOccurrence(r('every fri')!.rule, FRI)).toBe(FRI)
  })
})
