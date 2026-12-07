import { describe as group, expect, it } from 'vitest'
import { rainTip, type Hour } from './weather'

// Saturday 28 Nov 2026, hourly for two days. `wet` maps hour index (24+ is tomorrow) → chance of rain.
function day(wet: Record<number, number>, code = 61): Hour[] {
  return Array.from({ length: 48 }, (_, i) => {
    const t = new Date(2026, 10, 28, i)
    const p = wet[i] ?? 0
    return { t, temp: 45, rain: p, code: p ? code : 3 }
  })
}
const at = (h: number) => new Date(2026, 10, 28, h, 10)

group('rain tip', () => {
  it('says dry when nothing is coming', () => {
    expect(rainTip(day({}), at(7))).toBe('No rain expected today.')
  })
  it('gives a start and end time', () => {
    expect(rainTip(day({ 15: 60, 16: 80, 17: 55 }), at(7))).toBe('Rain likely from 3 pm to 6 pm. Bring a jacket.')
  })
  it('handles rain that lasts into the night', () => {
    expect(rainTip(day({ 20: 60, 21: 70, 22: 70 }), at(7))).toBe('Rain likely from 8 pm on. Bring a jacket.')
  })
  it('says when rain that is already falling stops', () => {
    expect(rainTip(day({ 7: 90, 8: 80, 9: 60 }), at(7))).toBe('Rain until about 10 am.')
  })
  it('mentions a small chance', () => {
    expect(rainTip(day({ 12: 35 }), at(7))).toBe('A small chance of rain around noon.')
  })
  it('ignores rain that already passed', () => {
    expect(rainTip(day({ 8: 90 }), at(11))).toBe('No rain expected today.')
  })
  it('calls snow snow', () => {
    expect(rainTip(day({ 9: 70, 10: 70 }, 73), at(7))).toBe('Snow likely from 9 am to 11 am. Dress warm.')
  })
  it('looks at tomorrow after 10 pm', () => {
    expect(rainTip(day({ [24 + 14]: 70 }), at(23))).toBe('Rain likely tomorrow from 2 pm to 3 pm. Bring a jacket.')
  })
})
