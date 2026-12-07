import { describe, expect, it } from 'vitest'
import { budgetView, money, type BudgetSnapshot } from './budget'

const data: BudgetSnapshot = {
  month: '2026-11',
  flex: { budget: 3000, spent: 1200 },
  categories: [
    { name: 'Coffee Shops', budget: 60, spent: 75 },
    { name: 'Groceries', budget: 700, spent: 600 },
    { name: 'Shopping', budget: 1000, spent: 400 },
    { name: 'Restaurants & Bars', budget: 450, spent: 120 },
    { name: 'Gifts', budget: 0, spent: 50 },
    { name: 'Tiny', budget: 10, spent: 0 },
  ],
}
const now = new Date(2026, 10, 15, 9) // Nov 15: half the month gone

describe('budget view', () => {
  const v = budgetView({ data, updated_at: new Date(2026, 10, 15, 7).toISOString() }, now)!

  it('works out what is left and the pace', () => {
    expect(v.left).toBe(1800)
    expect(v.daysLeft).toBe(15)
    expect(v.pace).toBeCloseTo(0.5)
    expect(v.asOf).toBeNull()
  })

  it('shows the four biggest budgets, flagged by pace', () => {
    expect(v.bars.map((b) => [b.name, b.state])).toEqual([
      ['Shopping', 'ok'],
      ['Groceries', 'ahead'],
      ['Restaurants & Bars', 'ok'],
      ['Coffee Shops', 'over'],
    ])
    expect(v.bars[3].fill).toBe(1)
  })

  it('hides last month and flags old numbers', () => {
    expect(budgetView({ data, updated_at: '2026-11-30T12:00:00Z' }, new Date(2026, 11, 1, 8))).toBeNull()
    expect(budgetView({ data, updated_at: new Date(2026, 10, 12).toISOString() }, now)!.asOf).not.toBeNull()
    expect(budgetView(null, now)).toBeNull()
  })

  it('formats money', () => {
    expect(money(-3410.19)).toBe('$3,410')
  })
})
