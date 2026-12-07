import { useDeferredValue, useMemo, useState } from 'react'
import { useTasks } from '@/data/api'
import { useCapture } from '@/data/capture'
import type { Task } from '@/data/types'
import { CapturePreview } from '@/components/CapturePreview'
import { notify } from '@/lib/toast'
import { TaskList } from '@/components/TaskList'
import { Empty, Page, PageHeader } from '@/components/ui'

export default function Inbox() {
  const tasks = useTasks()
  const inbox = useMemo(
    () => tasks.filter((t) => t.status === 'inbox').sort((a, b) => b.created_at.localeCompare(a.created_at)),
    [tasks],
  )
  return (
    <Page>
      <PageHeader title="Inbox" subtitle="Captured, not yet sorted. Give each one an area, project or date." />
      <CaptureAdd placeholder="Add a task — try “call Tom fri #follow”" />
      <div className="mt-3">
        <TaskList tasks={inbox} empty={<Empty>Inbox zero. Nice.</Empty>} />
      </div>
    </Page>
  )
}

/** Add bar with plain-language parsing and a live preview. `defaults` fill in what the text doesn't say. */
export function CaptureAdd({ placeholder, defaults }: { placeholder: string; defaults?: Partial<Task> }) {
  const [v, setV] = useState('')
  const { parse, commit } = useCapture()
  const typed = useDeferredValue(v)
  const parsed = useMemo(() => (typed.trim() ? parse(typed) : null), [typed, parse])
  return (
    <div>
      <InlineAdd
        placeholder={placeholder}
        value={v}
        onChange={setV}
        onAdd={(text) => {
          const msg = commit(parse(text), defaults)
          if (msg && parse(text).kind === 'shopping') notify(msg)
        }}
      />
      <CapturePreview parsed={parsed} className="mt-2 px-1" />
    </div>
  )
}

export function InlineAdd({
  placeholder,
  onAdd,
  value,
  onChange,
}: {
  placeholder: string
  onAdd: (title: string) => void
  value?: string
  onChange?: (v: string) => void
}) {
  const [own, setOwn] = useState('')
  const v = value ?? own
  const setV = onChange ?? setOwn
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (v.trim()) onAdd(v.trim())
        setV('')
      }}
      className="flex items-center gap-2 rounded-2xl border border-line bg-surface-2 px-4 transition-colors focus-within:border-accent/50 md:rounded-lg md:px-3"
    >
      <span className="text-accent text-lg font-semibold">+</span>
      <input
        value={v}
        onChange={(e) => setV(e.target.value)}
        placeholder={placeholder}
        className="min-h-12 min-w-0 flex-1 bg-transparent outline-none placeholder:text-dim md:min-h-9"
      />
    </form>
  )
}
