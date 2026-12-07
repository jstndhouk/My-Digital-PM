import { describe, expect, it } from 'vitest'
import { countdown, tripPhase, tripRange } from './dates'

const t = (start_date: string | null, end_date: string | null) => ({ start_date, end_date })

describe('trip dates', () => {
  it('formats ranges', () => {
    expect(tripRange(t('2027-03-03', '2027-03-09'))).toBe('Mar 3 – 9, 2027')
    expect(tripRange(t('2027-03-30', '2027-04-02'))).toBe('Mar 30 – Apr 2, 2027')
    expect(tripRange(t('2027-12-30', '2028-01-02'))).toBe('Dec 30, 2027 – Jan 2, 2028')
    expect(tripRange(t('2027-03-03', null))).toBe('Mar 3, 2027')
    expect(tripRange(t(null, null))).toBe('')
  })
  it('places trips relative to today', () => {
    expect(tripPhase(t('2027-03-03', '2027-03-09'), '2027-03-01')).toBe('upcoming')
    expect(tripPhase(t('2027-03-03', '2027-03-09'), '2027-03-09')).toBe('now')
    expect(tripPhase(t('2027-03-03', '2027-03-09'), '2027-03-10')).toBe('past')
    expect(tripPhase(t(null, null), '2027-03-10')).toBe('undated')
  })
  it('counts down', () => {
    expect(countdown(t('2027-03-03', '2027-03-09'), '2027-03-02')).toBe('Tomorrow')
    expect(countdown(t('2027-03-03', '2027-03-09'), '2027-02-21')).toBe('In 10 days')
    expect(countdown(t('2027-03-03', '2027-03-09'), '2027-03-05')).toBe('Happening now')
    expect(countdown(t('2027-03-03', '2027-03-09'), '2027-03-12')).toBe('')
  })
})
