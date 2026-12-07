import { describe, expect, it } from 'vitest'
import type { BodyStat } from '@/data/types'
import { weightTrend } from './trend'

const w = (date: string, weight: number | null, updated_at = date): BodyStat =>
  ({ id: date + updated_at, date, weight, body_fat: null, lean_mass: null, muscle_mass: null, source: 'manual', created_at: '', updated_at, deleted_at: null }) as BodyStat

describe('weight trend', () => {
  it('averages the last 7 days and compares with the week before', () => {
    const rows = [w('2026-11-20', 186), w('2026-11-22', 184), w('2026-11-27', 183), w('2026-11-29', 181)]
    const t = weightTrend(rows, '2026-11-29')
    expect(t.avg).toBe(182) // 27th + 29th
    expect(t.n).toBe(2)
    expect(t.change).toBe(-3) // vs (186 + 184) / 2
  })
  it('uses the latest reading of a day and handles no history', () => {
    const t = weightTrend([w('2026-11-29', 185, 'a'), w('2026-11-29', 182, 'b')], '2026-11-29')
    expect(t).toEqual({ avg: 182, n: 1, change: null })
    expect(weightTrend([], '2026-11-29').avg).toBeNull()
  })
})
