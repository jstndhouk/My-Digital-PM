/*
  Global keyboard shortcuts (SPEC §5.5). Ignored while typing in a field.
  Actions apply to the J/K-highlighted task, or else the task open in the drawer.
*/
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { archiveTask, getRows, setTaskDone, trash, update } from '@/data/api'
import type { Priority, Task } from '@/data/types'
import { getCursor, setCursor, visibleTaskIds } from '@/lib/cursor'
import { useTaskPanel } from '@/lib/hooks'
import { notify, undoLast } from '@/lib/toast'
import { Panel } from './Panel'
import { ScheduleMenu } from './ScheduleMenu'
import { IconX } from './icons'

const GO: Record<string, [string, string]> = {
  t: ['/', 'Today'],
  i: ['/inbox', 'Inbox'],
  w: ['/week', 'Week'],
  b: ['/board', 'Board'],
  p: ['/projects', 'Projects'],
  f: ['/follow-ups', 'Follow-ups'],
  s: ['/shopping', 'Shopping'],
  a: ['/trash', 'Archive & Trash'],
  ',': ['/settings', 'Settings'],
}

export const SHORTCUTS: [string, string][] = [
  ['⌘K', 'Command bar: create, jump, search, run anything'],
  ['N', 'New task'],
  ['/', 'Search'],
  ['J / K', 'Move down / up'],
  ['Enter or E', 'Open task'],
  ['X', 'Complete / reopen'],
  ['S', 'Schedule'],
  ['D', 'Due date'],
  ['1 2 3', 'Priority low / med / high (again to clear)'],
  ['B', 'Block / unblock'],
  ['⌫', 'Move to trash'],
  ['⌘Z', 'Undo'],
  ['G then T I W B P F S', 'Go to Today, Inbox, Week, Board, Projects, Follow-ups, Shopping'],
  ['Esc', 'Close / clear selection'],
  ['?', 'This sheet'],
]

function isTyping(el: EventTarget | null) {
  const t = el as HTMLElement | null
  return Boolean(t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)))
}

export function KeyboardLayer({ onNewTask, onCommand }: { onNewTask: () => void; onCommand: () => void }) {
  const navigate = useNavigate()
  const { open, openId } = useTaskPanel()
  const [menu, setMenu] = useState<{ kind: 'schedule' | 'due'; task: Task } | null>(null)
  const [help, setHelp] = useState(false)
  const pendingG = useRef(0)

  // Keep the latest values without re-binding the listener.
  const state = useRef({ open, openId, menu, help, onNewTask, onCommand, navigate })
  state.current = { open, openId, menu, help, onNewTask, onCommand, navigate }

  useEffect(() => {
    function target(): Task | undefined {
      const id = getCursor() ?? state.current.openId
      return id ? getRows('tasks').find((t) => t.id === id && !t.deleted_at) : undefined
    }

    function onKey(e: KeyboardEvent) {
      const s = state.current
      const mod = e.metaKey || e.ctrlKey
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        s.onCommand()
        return
      }
      if (isTyping(e.target) || e.defaultPrevented) return
      if (mod && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        e.preventDefault()
        if (!undoLast()) notify('Nothing to undo')
        return
      }
      if (mod || e.altKey || s.menu || s.help) return
      if (document.querySelector('[role="dialog"]')) return // a modal is open

      const key = e.key
      if (pendingG.current > Date.now()) {
        pendingG.current = 0
        const dest = GO[key.toLowerCase()]
        if (dest) {
          e.preventDefault()
          setCursor(null)
          s.navigate(dest[0])
        }
        return
      }

      const t = target()
      const k = key === '/' && e.shiftKey ? '?' : key.length === 1 ? key.toLowerCase() : key
      switch (k) {
        case 'g':
          pendingG.current = Date.now() + 1200
          return
        case '?':
          setHelp(true)
          break
        case 'n':
        case 'c':
          s.onNewTask()
          break
        case '/':
          s.navigate('/search')
          break
        case 'j':
        case 'ArrowDown':
        case 'k':
        case 'ArrowUp': {
          const ids = visibleTaskIds()
          if (!ids.length) return
          const down = k === 'j' || k === 'ArrowDown'
          const i = ids.indexOf(getCursor() ?? '')
          const next = i < 0 ? (down ? 0 : ids.length - 1) : Math.max(0, Math.min(ids.length - 1, i + (down ? 1 : -1)))
          setCursor(ids[next])
          // Follow along in the drawer if it's open.
          if (s.openId) s.open(ids[next])
          break
        }
        case 'Enter':
        case 'e':
        case 'o':
          // Let Enter activate a focused button or link normally.
          if (k === 'Enter' && (e.target as HTMLElement).closest?.('button, a, [role="button"]')) return
          if (!t) return
          s.open(t.id)
          break
        case 'x':
          if (!t) return
          setTaskDone(t, t.status !== 'done')
          break
        case 's':
          if (!t) return
          setMenu({ kind: 'schedule', task: t })
          break
        case 'd':
          if (!t) return
          setMenu({ kind: 'due', task: t })
          break
        case '1':
        case '2':
        case '3': {
          if (!t) return
          const p: Priority = k === '1' ? 'low' : k === '2' ? 'med' : 'high'
          const next = t.priority === p ? 'none' : p
          update('tasks', t.id, { priority: next })
          notify(next === 'none' ? 'Priority cleared' : `Priority: ${next === 'med' ? 'medium' : next}`, () =>
            update('tasks', t.id, { priority: t.priority }),
          )
          break
        }
        case 'b':
          if (!t) return
          update('tasks', t.id, { blocked: !t.blocked })
          notify(t.blocked ? 'Unblocked' : 'Blocked', () => update('tasks', t.id, { blocked: t.blocked }))
          if (!t.blocked) s.open(t.id) // so you can type the reason
          break
        case 'Backspace':
        case 'Delete':
          if (!t) return
          trash('tasks', t.id)
          break
        case 'a':
          if (!t) return
          archiveTask(t)
          break
        case 'Escape':
          setCursor(null)
          return
        default:
          return
      }
      e.preventDefault()
    }

    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [])

  return (
    <>
      {menu && (
        <ScheduleMenu
          title={menu.task.title}
          heading={menu.kind === 'due' ? 'Due date' : 'Schedule'}
          current={menu.kind === 'due' ? menu.task.due_date : menu.task.scheduled_for}
          onPick={(d) => {
            const t = menu.task
            if (menu.kind === 'due') {
              update('tasks', t.id, { due_date: d })
              notify(d ? 'Due date set' : 'Due date removed', () => update('tasks', t.id, { due_date: t.due_date }))
            } else {
              const before = { scheduled_for: t.scheduled_for, status: t.status }
              update('tasks', t.id, {
                scheduled_for: d,
                ...(d && (t.status === 'inbox' || t.status === 'backlog') ? { status: 'up_next' as const } : {}),
              })
              notify(d ? 'Scheduled' : 'Unscheduled', () => update('tasks', t.id, before))
            }
          }}
          onClose={() => setMenu(null)}
        />
      )}
      {help && <ShortcutSheet onClose={() => setHelp(false)} />}
    </>
  )
}

function ShortcutSheet({ onClose }: { onClose: () => void }) {
  return (
    <Panel onClose={onClose} label="Keyboard shortcuts" modalOnDesktop>
      <div className="flex items-center px-5 pt-4 pb-2">
        <h2 className="flex-1 text-lg font-semibold">Keyboard shortcuts</h2>
        <button onClick={onClose} aria-label="Close" className="inline-flex size-9 items-center justify-center text-muted">
          <IconX size={18} />
        </button>
      </div>
      <div className="overflow-y-auto px-5 pb-5">
        {SHORTCUTS.map(([keys, label]) => (
          <div key={keys} className="flex items-center gap-4 border-b border-line py-2 last:border-0">
            <span className="w-40 shrink-0">
              {keys.split(' ').map((k, i, all) =>
                k === 'or' || k === 'then' || (k === '/' && all.length > 1) ? (
                  <span key={i} className="mx-1 text-meta text-dim">
                    {k}
                  </span>
                ) : (
                  <kbd
                    key={i}
                    className="mr-1 inline-flex h-6 min-w-6 items-center justify-center rounded-md border border-line-strong bg-surface-2 px-1.5 font-sans text-[12px] font-medium"
                  >
                    {k}
                  </kbd>
                ),
              )}
            </span>
            <span className="text-[13px] text-muted">{label}</span>
          </div>
        ))}
      </div>
    </Panel>
  )
}
