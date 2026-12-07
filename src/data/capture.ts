/*
  Turns a parsed capture into real rows. Shared by quick add and the add bars
  (the /api/capture endpoint has its own server-side version).
*/
import { useCallback, useMemo } from 'react'
import { parseCapture, type CaptureContext, type Parsed } from '@/lib/capture'
import { today } from '@/lib/dates'
import { notify } from '@/lib/toast'
import { create, getRows, update, useAreas, usePeople, useProjects, useStores } from './api'
import type { Task } from './types'

export function useCapture() {
  const areas = useAreas()
  const projects = useProjects()
  const people = usePeople()
  const stores = useStores()

  const ctx = useMemo<Omit<CaptureContext, 'today'>>(
    () => ({ areas, projects: projects.filter((p) => p.status !== 'done'), people, stores }),
    [areas, projects, people, stores],
  )

  const parse = useCallback((text: string): Parsed => parseCapture(text, { ...ctx, today: today() }), [ctx])
  return { parse, commit: commitCapture }
}

/**
 * Save a parsed capture. `defaults` fill in anything the text didn't say
 * (e.g. the project you're adding from, or the Today chip in quick add).
 * Returns a short description for a toast, or null if nothing was saved.
 */
export function commitCapture(p: Parsed, defaults: Partial<Task> = {}): string | null {
  if (p.kind === 'shopping') return addShopping(p.name, p.store_id)
  if (!p.title) return null

  let person_id: string | null = null
  if (p.person) person_id = p.person.id ?? create('people', { name: p.person.name }).id

  const area_id = p.area_id ?? defaults.area_id ?? null
  const project_id = p.project_id ?? defaults.project_id ?? null
  const scheduled_for = p.scheduled_for ?? defaults.scheduled_for ?? null
  // Unsorted captures go to the Inbox; anything with a home or a date is filed.
  const status =
    defaults.status && defaults.status !== 'inbox'
      ? defaults.status
      : scheduled_for || person_id
        ? 'up_next'
        : area_id || project_id
          ? 'backlog'
          : 'inbox'

  create('tasks', {
    ...defaults,
    title: p.title,
    area_id,
    project_id,
    scheduled_for,
    due_date: p.due_date ?? defaults.due_date ?? null,
    priority: p.priority !== 'none' ? p.priority : (defaults.priority ?? 'none'),
    person_id,
    follow_up_direction: person_id ? p.follow_up_direction : null,
    recurrence_rule: p.recurrence_rule ?? defaults.recurrence_rule ?? null,
    recurrence_mode: p.recurrence_mode ?? defaults.recurrence_mode ?? null,
    status,
  })
  return status === 'inbox' ? 'Added to Inbox' : 'Added'
}

/** Add to a store's Buy list, reusing an existing item (e.g. reactivating a Library staple) instead of duplicating it. */
function addShopping(name: string, storeId: string | null): string | null {
  if (!name) return null
  const stores = getRows('stores').filter((s) => !s.deleted_at)
  let lastStore: string | null = null
  try {
    lastStore = JSON.parse(localStorage.getItem('cos-last-store') ?? 'null')
  } catch {
    /* ignore */
  }
  const store = stores.find((s) => s.id === storeId) ?? stores.find((s) => s.id === lastStore) ?? stores[0]
  if (!store) {
    notify('Add a store in Shopping first')
    return null
  }
  const key = name.toLowerCase()
  const items = getRows('shopping_items').filter((i) => !i.deleted_at && i.store_id === store.id)
  const existing = items.find((i) => i.name.toLowerCase() === key)
  if (existing) {
    if (existing.list === 'provisions' && !existing.active) {
      update('shopping_items', existing.id, { active: true, checked: false })
      return `${existing.name} back on the ${store.name} list`
    }
    if (existing.list === 'considering') {
      update('shopping_items', existing.id, { list: 'buy', checked: false })
      return `${existing.name} moved to ${store.name} Buy list`
    }
    return `${existing.name} is already on the ${store.name} list`
  }
  // Remember the section from anything similar bought here before.
  const section = getRows('shopping_items').find((i) => i.store_id === store.id && i.name.toLowerCase() === key)?.section ?? null
  create('shopping_items', { name, store_id: store.id, list: 'buy', section, active: true })
  return `${name} → ${store.name}`
}
