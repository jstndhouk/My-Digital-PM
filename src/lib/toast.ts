// Tiny toast store (no library). Toasts can carry an action (Undo by default).
// Every toast with an Undo is also pushed onto the undo history, so ⌘Z reverses it.
import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  message: string
  undo?: () => void
  actionLabel?: string
}

let toasts: Toast[] = []
const listeners = new Set<() => void>()
let nextId = 1

function emit() {
  for (const l of listeners) l()
}

// ── Undo history ──
interface UndoEntry {
  id: number
  label: string
  run: () => void
}
const history: UndoEntry[] = []

/** Undo the most recent undoable action (⌘Z). Returns false if there's nothing to undo. */
export function undoLast(): boolean {
  const e = history.pop()
  if (!e) return false
  e.run()
  dismiss(e.id)
  notify(`Undid: ${e.label}`)
  return true
}

export function notify(message: string, undo?: () => void, actionLabel?: string, duration?: number) {
  const id = nextId++
  // Wrap so undo can only run once, whether from the toast button or ⌘Z.
  let used = false
  const once = undo
    ? () => {
        if (used) return
        used = true
        const i = history.findIndex((h) => h.id === id)
        if (i >= 0) history.splice(i, 1)
        undo()
      }
    : undefined
  if (once && !actionLabel) {
    history.push({ id, label: message, run: once })
    if (history.length > 50) history.shift()
  }
  const t: Toast = { id, message, undo: once, actionLabel }
  toasts = [...toasts.slice(-2), t]
  emit()
  // Infinity = stays until tapped (setTimeout would treat Infinity as 0).
  if (duration !== Infinity) setTimeout(() => dismiss(t.id), duration ?? (undo ? 5000 : 3500))
}

export function dismiss(id: number) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export function useToasts() {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => toasts,
  )
}
