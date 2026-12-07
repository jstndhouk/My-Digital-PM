// The keyboard cursor: which task J/K has highlighted. Cards subscribe to just their own id.
import { useSyncExternalStore } from 'react'

let cursorId: string | null = null
const listeners = new Set<() => void>()

export const getCursor = () => cursorId

export function setCursor(id: string | null) {
  if (id === cursorId) return
  cursorId = id
  for (const l of listeners) l()
  if (id) document.querySelector(`[data-task-id="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}

export function useIsCursor(id: string): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => cursorId === id,
  )
}

/** Task ids in the order they appear on screen (main content only, not the drawer). */
export function visibleTaskIds(): string[] {
  return [...document.querySelectorAll<HTMLElement>('main [data-task-id]')].map((el) => el.dataset.taskId!)
}
