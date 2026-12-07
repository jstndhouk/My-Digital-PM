import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { trash, update, useAllTasks, useAreas, useProjects } from '@/data/api'
import type { Project } from '@/data/types'
import { IconArrowLeft, IconTrash } from '@/components/icons'
import { TaskList, useOpenTask } from '@/components/TaskList'
import { TaskCard } from '@/components/TaskCard'
import { Empty, Field, IconButton, Page, SectionHeader, Select } from '@/components/ui'
import { useDraftField } from '@/lib/hooks'
import { CaptureAdd } from './Inbox'

export default function ProjectDetail() {
  const { id } = useParams()
  const project = useProjects().find((p) => p.id === id)
  if (!project)
    return (
      <Page>
        <Link to="/projects" className="text-muted">
          ← Projects
        </Link>
        <Empty>Project not found.</Empty>
      </Page>
    )
  return <Detail key={project.id} project={project} />
}

function Detail({ project }: { project: Project }) {
  const areas = useAreas()
  const tasks = useAllTasks()
  const navigate = useNavigate()
  const { open, openId } = useOpenTask()
  const [showDone, setShowDone] = useState(false)
  const set = (patch: Partial<Project>) => update('projects', project.id, patch)
  const name = useDraftField(project.name, (v) => set({ name: v.trim() || 'Untitled project' }))
  const notes = useDraftField(project.notes ?? '', (v) => set({ notes: v || null }))

  const { open: openTasks, done, subs } = useMemo(() => {
    const mine = tasks.filter((t) => t.project_id === project.id && !t.archived_at)
    const subs = new Map<string, typeof mine>()
    for (const t of mine) if (t.parent_id) subs.set(t.parent_id, [...(subs.get(t.parent_id) ?? []), t])
    const top = mine.filter((t) => !t.parent_id)
    const order = { in_progress: 0, up_next: 1, backlog: 2, inbox: 3, done: 4 }
    return {
      open: top.filter((t) => t.status !== 'done').sort((a, b) => order[a.status] - order[b.status] || a.sort_order - b.sort_order),
      done: top.filter((t) => t.status === 'done'),
      subs,
    }
  }, [tasks, project.id])

  return (
    <Page>
      <div className="flex items-center gap-1 pt-1">
        <Link to="/projects" className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-muted hover:text-ink md:min-h-8">
          <IconArrowLeft size={16} /> Projects
        </Link>
        <IconButton
          label="Delete project"
          className="ml-auto"
          onClick={() => {
            trash('projects', project.id, 'Project moved to trash')
            navigate('/projects')
          }}
        >
          <IconTrash size={16} />
        </IconButton>
      </div>
      <input
        value={name.value}
        onChange={(e) => name.onChange(e.target.value)}
        onBlur={name.onBlur}
        className="w-full bg-transparent text-xl font-semibold outline-none md:text-lg"
      />
      <div className="mt-2 grid grid-cols-2 gap-3">
        <Field label="Status">
          <Select value={project.status} onChange={(e) => set({ status: e.target.value as Project['status'] })}>
            <option value="active">Active</option>
            <option value="someday">Someday</option>
            <option value="done">Done</option>
          </Select>
        </Field>
        <Field label="Area">
          <Select value={project.area_id ?? ''} onChange={(e) => set({ area_id: e.target.value || null })}>
            <option value="">No area</option>
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <textarea
        value={notes.value}
        onChange={(e) => notes.onChange(e.target.value)}
        onBlur={notes.onBlur}
        placeholder="Goal or notes…"
        className="field-sizing-content mt-3 min-h-16 w-full resize-none rounded-md border border-line bg-surface px-3 py-2 outline-none placeholder:text-dim focus:border-accent"
      />

      <SectionHeader title="Tasks" count={openTasks.length} />
      <CaptureAdd
        placeholder="Add task to project"
        defaults={{ project_id: project.id, area_id: project.area_id, status: 'backlog' }}
      />
      <div className="mt-2 flex flex-col gap-1.5">
        {openTasks.map((t) => (
          <div key={t.id}>
            <TaskCard task={t} onOpen={open} hideProject selected={t.id === openId} />
            {subs.get(t.id)?.length ? (
              <div className="mt-1 ml-6 flex flex-col gap-1 border-l border-line pl-2">
                {subs.get(t.id)!.map((s) => (
                  <TaskCard key={s.id} task={s} onOpen={open} hideProject hideArea selected={s.id === openId} />
                ))}
              </div>
            ) : null}
          </div>
        ))}
      </div>
      {done.length > 0 && (
        <div className="mt-4">
          <button onClick={() => setShowDone(!showDone)} className="min-h-11 px-1 text-meta text-muted md:min-h-7">
            {showDone ? '▾' : '▸'} Done · {done.length}
          </button>
          {showDone && <TaskList tasks={done} hideProject />}
        </div>
      )}
    </Page>
  )
}
