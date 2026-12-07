/*
  Flex budget snapshot from Monarch (totals only). A scheduled Claude task saves it to
  `budget_snapshot` each morning and midday; the app only reads it. Refreshed every 30 min,
  kept in the saved cache for offline.
*/
import { useQuery } from '@tanstack/react-query'
import { getDaysInMonth } from 'date-fns'
import { supabase } from '@/lib/supabase'

export interface BudgetSnapshot {
  month: string // YYYY-MM
  flex: { budget: number; spent: number }
  categories: { name: string; budget: number; spent: number }[]
}

const HALF_HOUR = 30 * 60_000

export function useBudget() {
  return useQuery({
    queryKey: ['budget'],
    queryFn: async () => {
      const { data, error } = await supabase.from('budget_snapshot').select('data, updated_at').maybeSingle()
      if (error) throw error
      return data as { data: BudgetSnapshot; updated_at: string } | null
    },
    staleTime: HALF_HOUR,
    refetchInterval: HALF_HOUR,
  })
}

export interface BudgetBar {
  name: string
  spent: number
  budget: number
  fill: number // 0–1, capped
  state: 'ok' | 'ahead' | 'over' // ahead = spending faster than the month is going
}

export interface BudgetView {
  left: number // negative = over
  budget: number
  daysLeft: number
  pace: number // share of the month gone, 0–1
  bars: BudgetBar[]
  asOf: Date | null // set when the numbers are more than a day and a half old
}

/** What the dashboard shows, or null when there's no snapshot for this month yet. */
export function budgetView(snap: { data: BudgetSnapshot; updated_at: string } | null | undefined, now: Date): BudgetView | null {
  if (!snap) return null
  const { data } = snap
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  if (data.month !== month || !(data.flex?.budget > 0)) return null
  const days = getDaysInMonth(now)
  const pace = now.getDate() / days
  const bars = [...(data.categories ?? [])]
    .filter((c) => c.budget > 0)
    .sort((a, b) => b.budget - a.budget)
    .slice(0, 4)
    .map((c): BudgetBar => {
      const share = c.spent / c.budget
      return { ...c, fill: Math.min(1, Math.max(0, share)), state: share > 1 ? 'over' : share > pace + 0.05 ? 'ahead' : 'ok' }
    })
  const updated = new Date(snap.updated_at)
  return {
    left: Math.round(data.flex.budget - data.flex.spent),
    budget: data.flex.budget,
    daysLeft: days - now.getDate(),
    pace,
    bars,
    asOf: now.getTime() - updated.getTime() > 36 * 3600_000 ? updated : null,
  }
}

export const money = (n: number) => '$' + Math.round(Math.abs(n)).toLocaleString('en-US')
