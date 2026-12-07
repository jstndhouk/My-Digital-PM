import { useState } from 'react'
import { trash, update } from '@/data/api'
import type { Store } from '@/data/types'
import { useDraftField } from '@/lib/hooks'
import { IconChevronDown, IconChevronUp, IconX } from './icons'
import { Button, Field, IconButton, TextInput } from './ui'

/** Edit a store's name and its sections in aisle order. */
export function StoreEditor({ store, onDeleted }: { store: Store; onDeleted?: () => void }) {
  const name = useDraftField(store.name, (v) => update('stores', store.id, { name: v.trim() || 'Store' }))
  const [newSection, setNewSection] = useState('')
  const sections = store.sections
  const setSections = (s: string[]) => update('stores', store.id, { sections: s })

  function move(i: number, d: -1 | 1) {
    const s = sections.slice()
    const j = i + d
    if (j < 0 || j >= s.length) return
    ;[s[i], s[j]] = [s[j], s[i]]
    setSections(s)
  }

  return (
    <div className="space-y-3">
      <Field label="Store name">
        <TextInput value={name.value} onChange={(e) => name.onChange(e.target.value)} onBlur={name.onBlur} />
      </Field>
      <div>
        <div className="mb-1 text-meta font-medium tracking-wide text-dim uppercase">Sections, in aisle order</div>
        <div className="divide-y divide-line rounded-md border border-line">
          {sections.map((s, i) => (
            <div key={s + i} className="flex min-h-11 items-center gap-1 pl-3 md:min-h-9">
              <span className="w-5 text-meta text-dim">{i + 1}</span>
              <span className="flex-1 truncate">{s}</span>
              <IconButton label="Move up" onClick={() => move(i, -1)} disabled={i === 0}>
                <IconChevronUp size={16} />
              </IconButton>
              <IconButton label="Move down" onClick={() => move(i, 1)} disabled={i === sections.length - 1}>
                <IconChevronDown size={16} />
              </IconButton>
              <IconButton label="Remove section" onClick={() => setSections(sections.filter((_, k) => k !== i))}>
                <IconX size={14} />
              </IconButton>
            </div>
          ))}
          <form
            onSubmit={(e) => {
              e.preventDefault()
              const v = newSection.trim()
              if (v && !sections.includes(v)) setSections([...sections, v])
              setNewSection('')
            }}
            className="flex items-center gap-2 px-3"
          >
            <span className="text-dim">+</span>
            <input
              value={newSection}
              onChange={(e) => setNewSection(e.target.value)}
              placeholder="Add section (e.g. Produce)"
              className="min-h-11 flex-1 bg-transparent outline-none placeholder:text-dim md:min-h-9"
            />
          </form>
        </div>
      </div>
      {onDeleted && (
        <Button
          variant="danger"
          onClick={() => {
            trash('stores', store.id, 'Store moved to trash')
            onDeleted()
          }}
        >
          Delete store
        </Button>
      )}
    </div>
  )
}
