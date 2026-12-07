// Review steps 1–4: Inbox, overdue and slipped, projects, follow-ups.
import { useMemo } from 'react'
import { Link } from 'react-router'
import { create, update, useAreas, usePeople, useProjects, useTasks } from '@/data/api'
import type { Project, Review, Task } from '@/data/types'
import { notify } from '@/lib/toast'
import { today } from '@/lib/dates'
import { InlineAdd } from '@/routes/Inbox'
import { act, AllClear, doneChip, ReviewTask, Stack, trashChip } from './shared'
import { plannedDays } from './week'

const open = (t: Task) => t.status !== 'done'

// ───────────── 1. Inbox ─────────────

export function InboxStep() {
  const tasks = useTasks()
  const inbox = useMemo(
    () => tasks.filter((t) => t.status === 'inbox').sort((a, b) => a.created_at.localeCompare(b.created_at)),
    [tasks],
  )
  if (!inbox.length) return <AllClear>Inbox zero. Nothing to sort.</AllClear>
  return (
    <Stack>
      <p className="text-meta text-dim">{inbox.length} to sort</p>
      {inbox.map((t) => (
        <ReviewTask
          key={t.id}
          task={t}
          chips={[
            { label: 'Up next', onClick: () => act(t, { status: 'up_next' }, `“${t.title}” is up next`) },
            { label: 'Backlog', onClick: () => act(t, { status: 'backlog' }, `“${t.title}” moved to the backlog`) },
            doneChip(t),
            trashChip(t),
          ]}
        />
      ))}
    </Stack>
  )
}

// ───────────── 2. Overdue and slipped ─────────────

export function OverdueStep({ review }: { review: Review }) {
  const tasks = useTasks()
  const t0 = today()
  const monday = plannedDays(review.week_of)[0]
  const late = useMemo(
    () =>
      tasks
        .filter((t) => open(t) && !t.person_id && ((t.scheduled_for && t.scheduled_for < t0) || (t.due_date && t.due_date < t0)))
        .sort((a, b) => (a.scheduled_for ?? a.due_date ?? '').localeCompare(b.scheduled_for ?? b.due_date ?? '')),
    [tasks, t0],
  )
  if (!late.length) return <AllClear>Nothing overdue. Nice.</AllClear>
  return (
    <Stack>
      {late.map((t) => {
        const chips = [
          { label: 'Next week', onClick: () => act(t, { scheduled_for: monday, status: 'up_next' }, `“${t.title}” moved to Monday`) },
          ...(t.scheduled_for && t.scheduled_for < t0
            ? [{ label: 'Unschedule', onClick: () => act(t, { scheduled_for: null }, `“${t.title}” unscheduled`) }]
            : []),
          ...(t.due_date && t.due_date < t0
            ? [{ label: 'Clear deadline', onClick: () => act(t, { due_date: null }, `Deadline cleared on “${t.title}”`) }]
            : []),
          {
            label: 'Backlog',
            onClick: () => act(t, { status: 'backlog', scheduled_for: null }, `“${t.title}” moved to the backlog`),
          },
          doneChip(t),
          trashChip(t),
        ]
        return <ReviewTask key={t.id} task={t} chips={chips} />
      })}
    </Stack>
  )
}

// ───────────── 3. Projects ─────────────

export function ProjectsStep() {
  const projects = useProjects()
  const tasks = useTasks()
  const active = useMemo(() => projects.filter((p) => p.status === 'active' && !p.archived_at), [projects])
  if (!active.length) return <AllClear>No active projects.</AllClear>
  return (
    <Stack>
      {active.map((p) => (
        <ProjectRow key={p.id} project={p} tasks={tasks.filter((t) => t.project_id === p.id && open(t))} />
      ))}
    </Stack>
  )
}

function setProjectStatus(p: Project, status: Project['status'], label: string) {
  const before = p.status
  update('projects', p.id, { status })
  notify(label, () => update('projects', p.id, { status: before }))
}

function ProjectRow({ project, tasks }: { project: Project; tasks: Task[] }) {
  const areas = useAreas()
  const area = areas.find((a) => a.id === project.area_id)
  const next = tasks
    .filter((t) => t.status === 'in_progress' || t.status === 'up_next')
    .sort((a, b) => (a.status === b.status ? a.sort_order - b.sort_order : a.status === 'in_progress' ? -1 : 1))[0]

  return (
    <div className="rounded-2xl border border-line bg-surface p-4 md:rounded-lg md:p-3">
      <div className="flex items-center gap-2">
        {area && <span className="size-2 shrink-0 rounded-full" style={{ background: area.color }} />}
        <Link to={`/projects/${project.id}`} className="min-w-0 truncate font-semibold hover:underline">
          {project.name}
        </Link>
        <span className="text-meta text-dim tabular-nums">
          {tasks.length} open task{tasks.length === 1 ? '' : 's'}
        </span>
      </div>
      <div className="mt-2 text-[14px] md:text-card">
        {next ? (
          <>
            <span className="text-dim">Next: </span>
            {next.title}
          </>
        ) : (
          <span className="text-prio-med">No next action</span>
        )}
      </div>
      {!next && (
        <div className="mt-2">
          <InlineAdd
            placeholder="Add the next action"
            onAdd={(title) => create('tasks', { title, project_id: project.id, area_id: project.area_id, status: 'up_next' })}
          />
        </div>
      )}
      <div className="mt-2.5 flex gap-1.5">
        <button
          onClick={() => setProjectStatus(project, 'someday', `“${project.name}” moved to Someday`)}
          className="min-h-9 rounded-full border border-line-strong/50 bg-surface-2 px-3 text-[13px] font-medium text-muted hover:text-ink md:min-h-7 md:text-meta"
        >
          Someday
        </button>
        <button
          onClick={() => setProjectStatus(project, 'done', `“${project.name}” marked done`)}
          className="min-h-9 rounded-full border border-line-strong/50 bg-surface-2 px-3 text-[13px] font-medium text-muted hover:text-ink md:min-h-7 md:text-meta"
        >
          Done
        </button>
      </div>
    </div>
  )
}

// ───────────── 4. Follow-ups ─────────────

export function FollowUpsStep({ review }: { review: Review }) {
  const tasks = useTasks()
  const people = usePeople()
  const monday = plannedDays(review.week_of)[0]
  const t0 = today()
  const follow = useMemo(() => tasks.filter((t) => open(t) && t.person_id), [tasks])
  const groups: [string, Task[]][] = [
    ['I owe', follow.filter((t) => t.follow_up_direction !== 'waiting_on')],
    ['Waiting on', follow.filter((t) => t.follow_up_direction === 'waiting_on')],
  ]
  if (!follow.length) return <AllClear>No open follow-ups.</AllClear>
  const name = (t: Task) => people.find((p) => p.id === t.person_id)?.name ?? 'them'

  return (
    <div className="space-y-5">
      {groups.map(([title, list]) =>
        list.length ? (
          <section key={title}>
            <h3 className="mb-2 text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">
              {title} · {list.length}
            </h3>
            <Stack>
              {list.map((t) => (
                <ReviewTask
                  key={t.id}
                  task={t}
                  chips={[
                    { label: 'Today', onClick: () => act(t, { scheduled_for: t0, status: 'up_next' }, `Follow up with ${name(t)} today`) },
                    { label: 'Next week', onClick: () => act(t, { scheduled_for: monday, status: 'up_next' }, `Follow up with ${name(t)} Monday`) },
                    doneChip(t),
                    trashChip(t),
                  ]}
                />
              ))}
            </Stack>
          </section>
        ) : null,
      )}
    </div>
  )
}
