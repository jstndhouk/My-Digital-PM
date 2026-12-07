import clsx from 'clsx'
import { useDeferredValue, useMemo, useRef, useState } from 'react'
import { useAreas } from '@/data/api'
import { useCapture } from '@/data/capture'
import { today } from '@/lib/dates'
import { notify } from '@/lib/toast'
import { CapturePreview } from './CapturePreview'
import { Panel } from './Panel'

/**
 * Fast capture with plain-language parsing ("call Tom fri #follow !high", "buy milk @kroger").
 * The chips below are defaults for anything the text doesn't say. No area or date → Inbox.
 * Enter adds and stays open for the next one.
 */
export function QuickAdd({ onClose, defaultToday }: { onClose: () => void; defaultToday?: boolean }) {
  const areas = useAreas()
  const [title, setTitle] = useState('')
  const [areaId, setAreaId] = useState<string | null>(null)
  const [forToday, setForToday] = useState(Boolean(defaultToday))
  const [count, setCount] = useState(0)
  const [last, setLast] = useState<string | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const { parse, commit } = useCapture()
  const typed = useDeferredValue(title)
  const parsed = useMemo(() => (typed.trim() ? parse(typed) : null), [typed, parse])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return close()
    const msg = commit(parse(title), { area_id: areaId, scheduled_for: forToday ? today() : null })
    if (!msg) return
    setLast(msg)
    setTitle('')
    setCount((c) => c + 1)
    inputRef.current?.focus()
  }

  function close() {
    if (count) notify(count === 1 ? 'Added 1 task' : `Added ${count} tasks`)
    onClose()
  }

  return (
    <Panel onClose={close} label="New task" modalOnDesktop>
      <form onSubmit={submit} className="px-4 pt-2 pb-4">
        <input
          ref={inputRef}
          autoFocus
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="What needs doing?"
          autoCapitalize="sentences"
          autoComplete="off"
          enterKeyHint="done"
          className="h-14 w-full bg-transparent text-[22px] font-medium tracking-[-0.02em] outline-none placeholder:text-dim md:text-lg"
        />
        <CapturePreview parsed={parsed} className="mb-2" />
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Chip active={forToday} onClick={() => setForToday(!forToday)}>
            Today
          </Chip>
          {areas.map((a) => (
            <Chip key={a.id} active={areaId === a.id} onClick={() => setAreaId(areaId === a.id ? null : a.id)}>
              <span className="size-1.5 rounded-full" style={{ background: a.color }} />
              {a.name}
            </Chip>
          ))}
        </div>
        <div className="mt-4 flex items-center gap-2">
          <span className="text-meta text-dim">
            {last ?? (parsed?.tokens.length ? 'Enter to add' : 'Try “call Tom fri #follow !high”')}
          </span>
          <button type="button" onClick={close} className="ml-auto min-h-11 px-3 text-muted md:min-h-8">
            Done
          </button>
          <button className="bg-accent min-h-11 rounded-xl px-5 font-semibold text-on-accent transition-transform active:scale-95 md:min-h-8 md:rounded-md">
            Add
          </button>
        </div>
      </form>
    </Panel>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onMouseDown={(e) => e.preventDefault() /* keep keyboard open */}
      onClick={onClick}
      className={clsx(
        'flex min-h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-medium transition-all active:scale-95 md:min-h-7',
        active ? 'border-accent/60 bg-accent/15 text-accent' : 'border-line-strong bg-surface-2 text-muted',
      )}
    >
      {children}
    </button>
  )
}
