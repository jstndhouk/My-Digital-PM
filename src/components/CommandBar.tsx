/*
  ⌘K command bar: type to create a task (with plain-language parsing), jump anywhere,
  find a task or project, or act on the selected task. ↑/↓ to move, Enter to run.
*/
import clsx from 'clsx'
import { useDeferredValue, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import { useNavigate } from 'react-router'
import { archiveTask, getRows, setTaskDone, trash, update, useAllTasks, useProjects, useStores } from '@/data/api'
import { useCapture } from '@/data/capture'
import { queryClient } from '@/data/sync'
import type { Task } from '@/data/types'
import { getCursor } from '@/lib/cursor'
import { today, tomorrow } from '@/lib/dates'
import { useTaskPanel } from '@/lib/hooks'
import { notify } from '@/lib/toast'
import { CapturePreview } from './CapturePreview'
import * as I from './icons'

interface Cmd {
  id: string
  group: string
  label: string
  hint?: string
  icon: ComponentType<{ size?: number; className?: string }>
  keywords?: string
  run: () => void
}

const VIEWS: [string, string, Cmd['icon'], string][] = [
  ['/', 'Today', I.IconToday, 'G T'],
  ['/inbox', 'Inbox', I.IconInbox, 'G I'],
  ['/week', 'Week', I.IconWeek, 'G W'],
  ['/board', 'Board', I.IconBoard, 'G B'],
  ['/projects', 'Projects', I.IconFolder, 'G P'],
  ['/follow-ups', 'Follow-ups', I.IconUsers, 'G F'],
  ['/shopping', 'Shopping', I.IconCart, 'G S'],
  ['/trash', 'Archive & Trash', I.IconArchive, 'G A'],
  ['/settings', 'Settings', I.IconSettings, 'G ,'],
]

/** Simple fuzzy score: substring beats in-order letters; 0 = no match. */
function score(q: string, text: string): number {
  const t = text.toLowerCase()
  if (!q) return 1
  const i = t.indexOf(q)
  if (i === 0) return 100
  if (i > 0) return 80 - Math.min(i, 40)
  let j = 0
  for (const ch of t) if (ch === q[j]) j++
  return j === q.length ? 20 : 0
}

export default function CommandBar({ onClose, onNewTask }: { onClose: () => void; onNewTask: () => void }) {
  const navigate = useNavigate()
  const { open, openId } = useTaskPanel()
  const { parse, commit } = useCapture()
  const tasks = useAllTasks()
  const projects = useProjects()
  const stores = useStores()
  const [q, setQ] = useState('')
  const query = useDeferredValue(q.trim())
  const [index, setIndex] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const target = useMemo<Task | undefined>(() => {
    const id = getCursor() ?? openId
    return id ? getRows('tasks').find((t) => t.id === id && !t.deleted_at) : undefined
    // tasks dependency keeps it fresh after edits
  }, [openId, tasks]) // eslint-disable-line react-hooks/exhaustive-deps

  const parsed = useMemo(() => (query ? parse(query) : null), [query, parse])

  const commands = useMemo<Cmd[]>(() => {
    const go = (path: string) => () => navigate(path)
    const list: Cmd[] = []

    if (target) {
      const t = target
      const done = t.status === 'done'
      list.push(
        { id: 'c-done', group: `“${t.title}”`, label: done ? 'Reopen' : 'Complete', hint: 'X', icon: I.IconCheck, run: () => setTaskDone(t, !done) },
        {
          id: 'c-today', group: `“${t.title}”`, label: 'Schedule for today', hint: 'S', icon: I.IconToday,
          run: () => update('tasks', t.id, { scheduled_for: today(), status: t.status === 'inbox' || t.status === 'backlog' ? 'up_next' : t.status }),
        },
        { id: 'c-tmrw', group: `“${t.title}”`, label: 'Schedule for tomorrow', icon: I.IconCalendar, run: () => update('tasks', t.id, { scheduled_for: tomorrow() }) },
        { id: 'c-high', group: `“${t.title}”`, label: 'Priority: high', hint: '3', icon: I.IconFlag, run: () => update('tasks', t.id, { priority: 'high' }) },
        { id: 'c-block', group: `“${t.title}”`, label: t.blocked ? 'Unblock' : 'Mark blocked', hint: 'B', icon: I.IconBlock, run: () => update('tasks', t.id, { blocked: !t.blocked }) },
        { id: 'c-arch', group: `“${t.title}”`, label: 'Archive', hint: 'A', icon: I.IconArchive, run: () => archiveTask(t) },
        { id: 'c-del', group: `“${t.title}”`, label: 'Move to trash', hint: '⌫', icon: I.IconTrash, run: () => trash('tasks', t.id) },
      )
    }

    list.push({ id: 'new', group: 'Actions', label: 'New task', hint: 'N', icon: I.IconPlus, run: onNewTask })
    for (const [path, label, icon, hint] of VIEWS)
      list.push({ id: `go${path}`, group: 'Go to', label, hint, icon, keywords: 'go view open', run: go(path) })
    list.push(
      { id: 'search', group: 'Actions', label: 'Search everything', hint: '/', icon: I.IconSearch, run: go('/search') },
      {
        id: 'refresh', group: 'Actions', label: 'Refresh all data', icon: I.IconArrowRight,
        run: () => {
          void queryClient.invalidateQueries()
          notify('Refreshing…')
        },
      },
    )
    for (const s of stores) {
      list.push(
        { id: `shop-${s.id}`, group: 'Stores', label: `Shopping list: ${s.name}`, icon: I.IconCart, run: go(`/shopping/${s.id}`) },
        { id: `go-${s.id}`, group: 'Stores', label: `Store mode: ${s.name}`, icon: I.IconCart, run: go(`/shopping/${s.id}/go`) },
      )
    }
    for (const p of projects)
      if (!p.archived_at && p.status !== 'done')
        list.push({ id: `p-${p.id}`, group: 'Projects', label: p.name, icon: I.IconFolder, run: go(`/projects/${p.id}`) })
    return list
  }, [target, stores, projects, navigate, onNewTask])

  const results = useMemo<Cmd[]>(() => {
    const ql = query.toLowerCase()
    if (!ql) return commands.filter((c) => c.group !== 'Projects' && c.group !== 'Stores')
    const out: Cmd[] = []
    // 1. Create from what you typed
    if (parsed) {
      const label =
        parsed.kind === 'shopping' ? `Add “${parsed.name}” to shopping` : `Create task “${parsed.title || query}”`
      out.push({
        id: 'create', group: 'Create', label, hint: '↵', icon: I.IconPlus,
        run: () => {
          const msg = commit(parsed)
          if (msg) notify(msg)
        },
      })
    }
    // 2. Matching commands
    const scored = commands
      .map((c) => ({ c, s: Math.max(score(ql, c.label), c.keywords ? score(ql, c.keywords) / 2 : 0) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .map((x) => x.c)
    out.push(...scored.slice(0, 8))
    // 3. Matching tasks
    const taskHits = tasks
      .filter((t) => !t.archived_at && t.status !== 'done')
      .map((t) => ({ t, s: score(ql, t.title) }))
      .filter((x) => x.s >= 20)
      .sort((a, b) => b.s - a.s)
      .slice(0, 6)
    for (const { t } of taskHits)
      out.push({ id: `t-${t.id}`, group: 'Tasks', label: t.title, icon: I.IconCheck, run: () => open(t.id) })
    // Put exact command matches above "Create" when the query is clearly a command.
    if (out.length > 1 && out[0].id === 'create' && score(ql, out[1].label) === 100 && out[1].group !== 'Tasks') {
      ;[out[0], out[1]] = [out[1], out[0]]
    }
    return out
  }, [query, commands, parsed, commit, tasks, open])

  useEffect(() => setIndex(0), [query])
  useEffect(() => {
    listRef.current?.querySelector(`[data-i="${index}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [index])

  function run(c: Cmd | undefined) {
    if (!c) return
    onClose()
    c.run()
  }

  function onKey(e: React.KeyboardEvent) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setIndex((i) => Math.min(results.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setIndex((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      run(results[index])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  let lastGroup = ''
  return (
    <div className="fixed inset-0 z-[70] flex items-start justify-center bg-scrim px-3 pt-[12vh] backdrop-blur-[3px]" onMouseDown={onClose} role="dialog" aria-label="Command bar">
      <div
        onMouseDown={(e) => e.stopPropagation()}
        className="glass-strong w-full max-w-xl overflow-hidden rounded-2xl shadow-float"
        style={{ animation: 'cos-rise .18s cubic-bezier(.2,.8,.2,1)' }}
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <I.IconSearch size={18} className="text-muted" />
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={onKey}
            placeholder="Create a task, jump to a view, find anything…"
            className="h-14 min-w-0 flex-1 bg-transparent text-[16px] outline-none placeholder:text-dim md:text-[15px]"
          />
          <kbd className="rounded-md border border-line-strong px-1.5 text-[11px] text-dim">esc</kbd>
        </div>
        {parsed && parsed.tokens.length > 0 && <CapturePreview parsed={parsed} className="border-b border-line px-4 py-2" />}
        <div ref={listRef} className="max-h-[52vh] overflow-y-auto p-1.5">
          {results.map((c, i) => {
            const header = c.group !== lastGroup ? c.group : null
            lastGroup = c.group
            return (
              <div key={c.id}>
                {header && <div className="truncate px-3 pt-2.5 pb-1 text-[10px] font-semibold tracking-[0.14em] text-dim uppercase">{header}</div>}
                <button
                  data-i={i}
                  onMouseMove={() => setIndex(i)}
                  onClick={() => run(c)}
                  className={clsx(
                    'flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px]',
                    i === index ? 'bg-surface-3 text-ink' : 'text-muted',
                  )}
                >
                  <c.icon size={16} className={i === index ? 'text-accent' : ''} />
                  <span className="min-w-0 flex-1 truncate">{c.label}</span>
                  {c.hint && <span className="text-[11px] text-dim">{c.hint}</span>}
                </button>
              </div>
            )
          })}
          {!results.length && <div className="px-3 py-6 text-center text-muted">No matches</div>}
        </div>
      </div>
    </div>
  )
}
