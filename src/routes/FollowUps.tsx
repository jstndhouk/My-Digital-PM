import { useMemo, useState } from 'react'
import { create, usePeople, useTasks } from '@/data/api'
import type { FollowUpDirection } from '@/data/types'
import { TaskList } from '@/components/TaskList'
import { Button, Empty, Page, PageHeader, Segmented, Select, TextInput } from '@/components/ui'
import { useLocalPref } from '@/lib/hooks'

type Filter = 'all' | FollowUpDirection

export default function FollowUps() {
  const tasks = useTasks()
  const people = usePeople()
  const [filter, setFilter] = useLocalPref<Filter>('cos-followups-filter', 'all')

  const groups = useMemo(() => {
    const open = tasks.filter((t) => t.person_id && t.status !== 'done')
    return people
      .map((p) => {
        const mine = open.filter((t) => t.person_id === p.id)
        return {
          person: p,
          iOwe: mine.filter((t) => t.follow_up_direction === 'i_owe'),
          waiting: mine.filter((t) => t.follow_up_direction !== 'i_owe'),
        }
      })
      .filter((g) => g.iOwe.length + g.waiting.length > 0)
  }, [tasks, people])

  return (
    <Page>
      <PageHeader title="Follow-ups" subtitle="Who's owed what." />
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: 'All' },
          { value: 'i_owe', label: 'I owe' },
          { value: 'waiting_on', label: 'Waiting on' },
        ]}
        className="mb-3 max-w-sm"
      />
      <NewFollowUp />
      {!groups.length && (
        <div className="mt-3">
          <Empty>No open follow-ups. Add one above, or set “Follow-up with” on any task.</Empty>
        </div>
      )}
      {groups.map(({ person, iOwe, waiting }) => (
        <section key={person.id} className="mt-5">
          <h2 className="mb-1 px-1 text-[13px] font-semibold">{person.name}</h2>
          <div className="grid gap-x-4 md:grid-cols-2">
            {filter !== 'waiting_on' && <TaskList title="I owe" tasks={iOwe} />}
            {filter !== 'i_owe' && <TaskList title="Waiting on" tasks={waiting} />}
          </div>
        </section>
      ))}
    </Page>
  )
}

function NewFollowUp() {
  const people = usePeople()
  const [title, setTitle] = useState('')
  const [personId, setPersonId] = useState('')
  const [dir, setDir] = useState<FollowUpDirection>('waiting_on')

  function submit(e: React.FormEvent) {
    e.preventDefault()
    let pid = personId
    if (pid === '__new') {
      const name = prompt('New person’s name')?.trim()
      if (!name) return
      pid = create('people', { name }).id
      setPersonId(pid)
    }
    if (!title.trim() || !pid) return
    create('tasks', { title: title.trim(), person_id: pid, follow_up_direction: dir, status: 'up_next' })
    setTitle('')
  }

  return (
    <form onSubmit={submit} className="grid gap-2 rounded-lg border border-line bg-surface p-3 md:grid-cols-[1fr_160px_200px_auto]">
      <TextInput value={title} onChange={(e) => setTitle(e.target.value)} placeholder="New follow-up…" />
      <Select value={personId} onChange={(e) => setPersonId(e.target.value)}>
        <option value="">Person…</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
        <option value="__new">+ New person…</option>
      </Select>
      <Segmented
        value={dir}
        onChange={setDir}
        options={[
          { value: 'i_owe', label: 'I owe' },
          { value: 'waiting_on', label: 'Waiting on' },
        ]}
      />
      <Button variant="primary" disabled={!title.trim() || !personId}>
        Add
      </Button>
    </form>
  )
}
