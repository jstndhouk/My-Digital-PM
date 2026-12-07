/*
  Shared lookup maps (area by id, subtask counts, …), computed once for the whole app
  instead of once per card — keeps long lists fast.
*/
import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { useAllTasks, useAreas, useLookup, usePeople, useProjects, useShoppingItems, useStores } from './api'
import type { Area, Person, Project, Store } from './types'

interface Lookups {
  areas: Map<string, Area>
  projects: Map<string, Project>
  people: Map<string, Person>
  stores: Map<string, Store>
  subtasks: Map<string, [number, number]>
  /** store id → number of items still to get */
  storeRemaining: Map<string, number>
}

const Ctx = createContext<Lookups | null>(null)

export function LookupProvider({ children }: { children: ReactNode }) {
  const areas = useLookup(useAreas())
  const projects = useLookup(useProjects())
  const people = useLookup(usePeople())
  const stores = useLookup(useStores())
  const tasks = useAllTasks()
  const items = useShoppingItems()

  const subtasks = useMemo(() => {
    const m = new Map<string, [number, number]>()
    for (const t of tasks) {
      if (!t.parent_id) continue
      const c = m.get(t.parent_id) ?? [0, 0]
      c[1]++
      if (t.status === 'done') c[0]++
      m.set(t.parent_id, c)
    }
    return m
  }, [tasks])

  const storeRemaining = useMemo(() => {
    const m = new Map<string, number>()
    for (const i of items) {
      if (!i.store_id || i.checked || !i.active || i.list === 'considering') continue
      m.set(i.store_id, (m.get(i.store_id) ?? 0) + 1)
    }
    return m
  }, [items])

  const value = useMemo(
    () => ({ areas, projects, people, stores, subtasks, storeRemaining }),
    [areas, projects, people, stores, subtasks, storeRemaining],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useLookups(): Lookups {
  const v = useContext(Ctx)
  if (!v) throw new Error('LookupProvider missing')
  return v
}
