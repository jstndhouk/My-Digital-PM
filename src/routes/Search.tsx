import { useDeferredValue, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useAllTasks, useProjects, useShoppingItems, useStores } from '@/data/api'
import { TaskList } from '@/components/TaskList'
import { Page, PageHeader, SectionHeader, TextInput } from '@/components/ui'

/** Searches the local cache: instant, and works offline. */
export default function Search() {
  const [q, setQ] = useState('')
  const query = useDeferredValue(q.trim().toLowerCase())
  const tasks = useAllTasks()
  const projects = useProjects()
  const items = useShoppingItems()
  const stores = useStores()

  const res = useMemo(() => {
    if (query.length < 2) return null
    const hit = (...s: (string | null | undefined)[]) => s.some((x) => x?.toLowerCase().includes(query))
    const open = tasks.filter((t) => hit(t.title, t.notes))
    return {
      tasks: open.filter((t) => t.status !== 'done' && !t.archived_at),
      done: open.filter((t) => t.status === 'done' || t.archived_at).slice(0, 30),
      projects: projects.filter((p) => hit(p.name, p.notes)),
      items: items.filter((i) => hit(i.name, i.notes)),
    }
  }, [query, tasks, projects, items])

  const storeName = (id: string | null) => stores.find((s) => s.id === id)?.name ?? 'No store'

  return (
    <Page>
      <PageHeader title="Search" />
      <TextInput autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tasks, notes, projects, shopping…" type="search" />
      {res && (
        <>
          {res.projects.length > 0 && (
            <section>
              <SectionHeader title="Projects" count={res.projects.length} />
              {res.projects.map((p) => (
                <Link key={p.id} to={`/projects/${p.id}`} className="block rounded-lg border border-line bg-surface px-3 py-3 hover:bg-surface-2">
                  {p.name}
                </Link>
              ))}
            </section>
          )}
          <TaskList title="Tasks" tasks={res.tasks} />
          <TaskList title="Done & archived" tasks={res.done} />
          {res.items.length > 0 && (
            <section>
              <SectionHeader title="Shopping" count={res.items.length} />
              <div className="flex flex-col gap-1.5">
                {res.items.map((i) => (
                  <Link
                    key={i.id}
                    to={`/shopping/${i.store_id ?? ''}`}
                    className="flex min-h-11 items-center justify-between rounded-lg border border-line bg-surface px-3 hover:bg-surface-2"
                  >
                    <span>{i.name}</span>
                    <span className="text-meta text-muted">
                      {storeName(i.store_id)} · {i.active ? i.list : 'library'}
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          )}
          {!res.tasks.length && !res.done.length && !res.projects.length && !res.items.length && (
            <p className="mt-6 text-center text-muted">No matches.</p>
          )}
        </>
      )}
    </Page>
  )
}
