import { useMemo } from 'react'
import { Link, useNavigate } from 'react-router'
import { create, useAllTasks, useAreas, useLookup, useProjects } from '@/data/api'
import type { ProjectStatus } from '@/data/types'
import { Empty, Page, PageHeader, Segmented } from '@/components/ui'
import { useLocalPref } from '@/lib/hooks'
import { InlineAdd } from './Inbox'

export default function Projects() {
  const projects = useProjects()
  const tasks = useAllTasks()
  const areas = useLookup(useAreas())
  const navigate = useNavigate()
  const [tab, setTab] = useLocalPref<ProjectStatus>('cos-projects-tab', 'active')

  const stats = useMemo(() => {
    const m = new Map<string, { done: number; total: number; next?: string }>()
    for (const t of tasks) {
      if (!t.project_id || t.parent_id || t.archived_at) continue
      const s = m.get(t.project_id) ?? { done: 0, total: 0 }
      s.total++
      if (t.status === 'done') s.done++
      else if (!s.next || t.status === 'in_progress' || t.status === 'up_next') s.next ??= t.title
      m.set(t.project_id, s)
    }
    return m
  }, [tasks])

  const list = projects.filter((p) => p.status === tab && !p.archived_at)

  return (
    <Page>
      <PageHeader title="Projects" />
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'active', label: 'Active' },
          { value: 'someday', label: 'Someday' },
          { value: 'done', label: 'Done' },
        ]}
        className="mb-3 max-w-sm"
      />
      <InlineAdd
        placeholder="New project"
        onAdd={(name) => {
          const p = create('projects', { name, status: tab === 'done' ? 'active' : tab })
          navigate(`/projects/${p.id}`)
        }}
      />
      <div className="mt-3 flex flex-col gap-1.5">
        {list.map((p) => {
          const s = stats.get(p.id) ?? { done: 0, total: 0 }
          const pct = s.total ? Math.round((s.done / s.total) * 100) : 0
          const area = p.area_id ? areas.get(p.area_id) : undefined
          return (
            <Link
              key={p.id}
              to={`/projects/${p.id}`}
              className="block rounded-lg border border-line bg-surface px-3 py-2.5 hover:border-line-strong hover:bg-surface-2"
            >
              <div className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate text-card font-medium">{p.name}</span>
                <span className="text-meta text-dim">
                  {s.done}/{s.total}
                </span>
              </div>
              <div className="mt-1.5 h-1 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-accent" style={{ width: `${pct}%` }} />
              </div>
              <div className="mt-1 flex gap-2 text-meta text-muted">
                {area && (
                  <span className="flex items-center gap-1">
                    <span className="size-1.5 rounded-full" style={{ background: area.color }} />
                    {area.name}
                  </span>
                )}
                {s.next && <span className="truncate">Next: {s.next}</span>}
              </div>
            </Link>
          )
        })}
        {!list.length && <Empty>No {tab} projects.</Empty>}
      </div>
    </Page>
  )
}
