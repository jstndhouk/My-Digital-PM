import { describe, expect, it } from 'vitest'
import { pastDays, plannedDays, reviewWeekOf } from './week'

// November 2026: Sun 29, Mon 30; Dec 3 is Thursday.
describe('review week', () => {
  it('uses the Sunday itself', () => expect(reviewWeekOf(new Date(2026, 10, 29, 15))).toBe('2026-11-29'))
  it('counts a late review (Mon–Wed) for the Sunday just gone', () => {
    expect(reviewWeekOf(new Date(2026, 10, 30))).toBe('2026-11-29')
    expect(reviewWeekOf(new Date(2026, 11, 2))).toBe('2026-11-29')
  })
  it('counts an early review (Thu–Sat) for the coming Sunday', () => {
    expect(reviewWeekOf(new Date(2026, 11, 3))).toBe('2026-12-06')
    expect(reviewWeekOf(new Date(2026, 10, 28))).toBe('2026-11-29')
  })
  it('plans Monday to Sunday after', () => {
    expect(plannedDays('2026-11-29')).toEqual([
      '2026-11-30',
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ])
  })
  it('looks back Monday to Sunday', () => expect(pastDays('2026-11-29')).toEqual({ from: '2026-11-23', to: '2026-11-29' }))
})
