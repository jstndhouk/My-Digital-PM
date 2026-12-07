import clsx from 'clsx'
import { format, parseISO } from 'date-fns'
import { useState } from 'react'
import { Link } from 'react-router'
import {
  archiveTask,
  create,
  scheduleTask,
  setTaskDone,
  trash,
  update,
  useAreas,
  usePeople,
  useProjects,
  useStores,
  useSubtasks,
  useTask,
} from '@/data/api'
import { PRIORITIES, STATUSES, STATUS_LABEL, type Priority, type Task } from '@/data/types'
import { today, tomorrow } from '@/lib/dates'
import { useDraftField } from '@/lib/hooks'
import { IconArchive, IconCheck, IconTrash, IconX } from './icons'
import { Panel } from './Panel'
import { RepeatField } from './RepeatField'
import { PRIORITY_RING } from './TaskCard'
import { Button, Field, IconButton, Segmented, Select, TextInput } from './ui'

export default function TaskEditor({ id, onClose, onOpen }: { id: string; onClose: () => void; onOpen: (id: string) => void }) {
  const task = useTask(id)
  return (
    <Panel onClose={onClose} label="Edit task">
      {task ? (
        <Editor key={task.id} task={task} onClose={onClose} onOpen={onOpen} />
      ) : (
        <div className="p-6 text-center text-muted">
          This task isn't here (it may have been deleted).
          <div className="mt-3">
            <Button variant="outline" onClick={onClose}>
              Close
            </Button>
          </div>
        </div>
      )}
    </Panel>
  )
}

function Editor({ task, onClose, onOpen }: { task: Task; onClose: () => void; onOpen: (id: string) => void }) {
  const areas = useAreas()
  const projects = useProjects()
  const people = usePeople()
  const stores = useStores()
  const subtasks = useSubtasks(task.id)
  const parent = useTask(task.parent_id)
  const set = (patch: Partial<Task>) => update('tasks', task.id, patch)

  const title = useDraftField(task.title, (v) => set({ title: v.trim() || 'Untitled' }))
  const notes = useDraftField(task.notes ?? '', (v) => set({ notes: v || null }))
  const reason = useDraftField(task.blocked_reason ?? '', (v) => set({ blocked_reason: v || null }))
  const done = task.status === 'done'

  function setArea(area_id: string | null) {
    // Giving an inbox item an area files it into the backlog.
    set({ area_id, ...(area_id && task.status === 'inbox' ? { status: 'backlog' as const } : {}) })
  }

  function addPerson() {
    const name = prompt('New person’s name')?.trim()
    if (!name) return
    const p = create('people', { name })
    set({ person_id: p.id, follow_up_direction: task.follow_up_direction ?? 'waiting_on' })
  }

  return (
    <>
      <div className="flex shrink-0 items-center gap-1 border-b border-line px-3 py-1.5">
        <Button variant={done ? 'outline' : 'primary'} onClick={() => setTaskDone(task, !done)}>
          <IconCheck size={14} strokeWidth={2.5} /> {done ? 'Reopen' : 'Complete'}
        </Button>
        <div className="ml-auto flex items-center">
          <IconButton
            label="Archive"
            onClick={() => {
              archiveTask(task)
              onClose()
            }}
          >
            <IconArchive size={16} />
          </IconButton>
          <IconButton
            label="Delete"
            onClick={() => {
              trash('tasks', task.id)
              onClose()
            }}
          >
            <IconTrash size={16} />
          </IconButton>
          <IconButton label="Close" onClick={onClose}>
            <IconX size={18} />
          </IconButton>
        </div>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-3">
        {parent && (
          <button onClick={() => onOpen(parent.id)} className="text-meta text-muted hover:text-accent">
            ↑ Subtask of “{parent.title}”
          </button>
        )}
        <textarea
          value={title.value}
          onChange={(e) => title.onChange(e.target.value.replace(/\n/g, ''))}
          onBlur={title.onBlur}
          rows={1}
          placeholder="Task title"
          className="field-sizing-content w-full resize-none bg-transparent text-lg leading-snug font-semibold outline-none placeholder:text-dim"
        />

        <div className="grid grid-cols-2 gap-3">
          <Field label="Status">
            <Select value={task.status} onChange={(e) => {
              const status = e.target.value as Task['status']
              if (status === 'done') setTaskDone(task, true)
              else set({ status, completed_at: null })
            }}>
              {STATUSES.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Priority">
            <Segmented<Priority>
              value={task.priority}
              onChange={(priority) => set({ priority })}
              options={PRIORITIES.map((p) => ({
                value: p,
                className: '!px-0.5 text-[12px] md:text-[13px]',
                label:
                  p === 'none' ? (
                    '–'
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <span className={clsx('size-3 rounded-full border-2', PRIORITY_RING[p])} />
                      {p === 'med' ? 'Med' : p[0].toUpperCase() + p.slice(1)}
                    </span>
                  ),
              }))}
            />
          </Field>
          <Field label="Area">
            <Select value={task.area_id ?? ''} onChange={(e) => setArea(e.target.value || null)}>
              <option value="">No area</option>
              {areas.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Project">
            <Select
              value={task.project_id ?? ''}
              onChange={(e) => {
                const project = projects.find((p) => p.id === e.target.value)
                set({
                  project_id: project?.id ?? null,
                  ...(project?.area_id && !task.area_id ? { area_id: project.area_id } : {}),
                  ...(project && task.status === 'inbox' ? { status: 'backlog' as const } : {}),
                })
              }}
            >
              <option value="">No project</option>
              {projects
                .filter((p) => p.status !== 'done' || p.id === task.project_id)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
            </Select>
          </Field>
          <Field label="Scheduled (do it on)">
            <TextInput
              type="date"
              value={task.scheduled_for ?? ''}
              onChange={(e) => scheduleTask(task, e.target.value || null)}
            />
            <div className="mt-1 flex gap-1">
              <QuickDate onClick={() => scheduleTask(task, today())}>Today</QuickDate>
              <QuickDate onClick={() => scheduleTask(task, tomorrow())}>Tmrw</QuickDate>
              {task.scheduled_for && <QuickDate onClick={() => scheduleTask(task, null)}>Clear</QuickDate>}
            </div>
          </Field>
          <Field label="Due (deadline)">
            <TextInput type="date" value={task.due_date ?? ''} onChange={(e) => set({ due_date: e.target.value || null })} />
            {task.due_date && (
              <div className="mt-1 flex gap-1">
                <QuickDate onClick={() => set({ due_date: null })}>Clear</QuickDate>
              </div>
            )}
          </Field>
        </div>

        <RepeatField task={task} />

        {/* Blocked */}
        <div className={clsx('rounded-lg border p-3', task.blocked ? 'border-blocked/50 bg-blocked/5' : 'border-line')}>
          <label className="flex min-h-8 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              checked={task.blocked}
              onChange={(e) => set({ blocked: e.target.checked })}
              className="size-4 accent-[var(--color-blocked)]"
            />
            <span className={task.blocked ? 'font-medium text-blocked' : 'text-muted'}>Blocked</span>
          </label>
          {task.blocked && (
            <TextInput
              className="mt-2"
              placeholder="What's it waiting on?"
              value={reason.value}
              onChange={(e) => reason.onChange(e.target.value)}
              onBlur={reason.onBlur}
            />
          )}
        </div>

        {/* Follow-up */}
        <div className="grid grid-cols-2 gap-3">
          <Field label="Follow-up with">
            <Select
              value={task.person_id ?? ''}
              onChange={(e) => {
                if (e.target.value === '__new') return addPerson()
                const person_id = e.target.value || null
                set({ person_id, follow_up_direction: person_id ? (task.follow_up_direction ?? 'waiting_on') : null })
              }}
            >
              <option value="">Nobody</option>
              {people.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
              <option value="__new">+ New person…</option>
            </Select>
          </Field>
          {task.person_id && (
            <Field label="Direction">
              <Segmented
                value={task.follow_up_direction ?? 'waiting_on'}
                onChange={(follow_up_direction) => set({ follow_up_direction })}
                options={[
                  { value: 'i_owe', label: 'I owe' },
                  { value: 'waiting_on', label: 'Waiting on' },
                ]}
              />
            </Field>
          )}
        </div>

        {/* Shopping trip */}
        <div className="grid grid-cols-2 items-end gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 md:min-h-8">
            <input
              type="checkbox"
              checked={task.type === 'shopping_trip'}
              onChange={(e) =>
                set({ type: e.target.checked ? 'shopping_trip' : 'task', store_id: e.target.checked ? (task.store_id ?? stores[0]?.id ?? null) : null })
              }
              className="size-4 accent-[var(--color-accent)]"
            />
            <span className="text-muted">Shopping trip</span>
          </label>
          {task.type === 'shopping_trip' && (
            <Select value={task.store_id ?? ''} onChange={(e) => set({ store_id: e.target.value || null })}>
              <option value="">Pick a store</option>
              {stores.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
          {task.type === 'shopping_trip' && task.store_id && (
            <Link
              to={`/shopping/${task.store_id}/go`}
              className="col-span-2 flex min-h-11 items-center justify-center rounded-md border border-accent/50 font-medium text-accent md:min-h-8"
            >
              Open Store mode →
            </Link>
          )}
        </div>

        <Field label="Notes">
          <textarea
            value={notes.value}
            onChange={(e) => notes.onChange(e.target.value)}
            onBlur={notes.onBlur}
            rows={3}
            placeholder="Add notes…"
            className="field-sizing-content min-h-20 w-full resize-none rounded-md border border-line bg-surface-2 px-3 py-2 outline-none placeholder:text-dim focus:border-accent"
          />
        </Field>

        {!task.parent_id && <Subtasks parent={task} subtasks={subtasks} onOpen={onOpen} />}

        <div className="pb-4 text-meta text-dim">
          Created {format(parseISO(task.created_at), 'MMM d, yyyy')}
          {task.completed_at && ` · Completed ${format(parseISO(task.completed_at), 'MMM d')}`}
        </div>
      </div>
    </>
  )
}

function QuickDate({ children, onClick }: { children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="min-h-8 rounded border border-line px-2 text-meta text-muted hover:border-line-strong hover:text-ink"
    >
      {children}
    </button>
  )
}

function Subtasks({ parent, subtasks, onOpen }: { parent: Task; subtasks: Task[]; onOpen: (id: string) => void }) {
  const [draft, setDraft] = useState('')
  function add(e: React.FormEvent) {
    e.preventDefault()
    const title = draft.trim()
    if (!title) return
    create('tasks', {
      title,
      parent_id: parent.id,
      area_id: parent.area_id,
      project_id: parent.project_id,
      status: 'backlog',
    })
    setDraft('')
  }
  return (
    <div>
      <div className="mb-1 text-meta font-medium tracking-wide text-dim uppercase">
        Subtasks {subtasks.length > 0 && `· ${subtasks.filter((s) => s.status === 'done').length}/${subtasks.length}`}
      </div>
      <div className="divide-y divide-line rounded-md border border-line">
        {subtasks.map((s) => {
          const done = s.status === 'done'
          return (
            <div key={s.id} className="flex min-h-11 items-center gap-2 px-2 md:min-h-9">
              <button
                aria-label={done ? 'Mark not done' : 'Complete'}
                onClick={() => setTaskDone(s, !done, false)}
                className="flex size-8 items-center justify-center"
              >
                <span
                  className={clsx(
                    'flex size-4 items-center justify-center rounded-full border-[1.5px]',
                    done ? 'border-accent bg-accent text-on-accent' : 'border-line-strong',
                  )}
                >
                  {done && <IconCheck size={10} strokeWidth={3} />}
                </span>
              </button>
              <button
                onClick={() => onOpen(s.id)}
                className={clsx('min-w-0 flex-1 truncate text-left text-card', done && 'text-dim line-through')}
              >
                {s.title}
              </button>
            </div>
          )
        })}
        <form onSubmit={add} className="flex items-center gap-2 px-2">
          <span className="flex size-8 items-center justify-center text-dim">+</span>
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Add subtask"
            className="min-h-11 min-w-0 flex-1 bg-transparent outline-none placeholder:text-dim md:min-h-9"
          />
        </form>
      </div>
    </div>
  )
}
