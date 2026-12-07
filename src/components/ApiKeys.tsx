/*
  Capture keys for Apple Shortcuts etc. A key is shown once; only its SHA-256 hash is saved.
  These are admin actions, so they talk to Supabase directly (online only) instead of the offline queue.
*/
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { format, parseISO } from 'date-fns'
import { useState } from 'react'
import { supabase } from '@/lib/supabase'
import { notify } from '@/lib/toast'
import { Button, TextInput } from './ui'

interface KeyRow {
  id: string
  name: string
  created_at: string
  last_used_at: string | null
  revoked_at: string | null
}

export const CAPTURE_URL = `${location.origin}/api/capture`

async function sha256Hex(s: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

function newKey() {
  const bytes = crypto.getRandomValues(new Uint8Array(24))
  const b64 = btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  return `cos_${b64}`
}

export function ApiKeys() {
  const qc = useQueryClient()
  const [name, setName] = useState('iPhone Shortcut')
  const [fresh, setFresh] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const keys = useQuery({
    queryKey: ['api_keys'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('api_keys')
        .select('id, name, created_at, last_used_at, revoked_at')
        .order('created_at', { ascending: false })
      if (error) throw error
      return data as KeyRow[]
    },
  })

  async function create() {
    setBusy(true)
    const key = newKey()
    const { error } = await supabase.from('api_keys').insert({ name: name.trim() || 'Key', key_hash: await sha256Hex(key) })
    setBusy(false)
    if (error) return notify(`Couldn't create key: ${error.message}`)
    setFresh(key)
    void qc.invalidateQueries({ queryKey: ['api_keys'] })
  }

  async function revoke(k: KeyRow) {
    if (!confirm(`Revoke “${k.name}”? Anything using it will stop working.`)) return
    const { error } = await supabase.from('api_keys').update({ revoked_at: new Date().toISOString() }).eq('id', k.id)
    if (error) return notify(error.message)
    void qc.invalidateQueries({ queryKey: ['api_keys'] })
  }

  const copy = (s: string) => navigator.clipboard.writeText(s).then(() => notify('Copied'))

  return (
    <div className="space-y-3 rounded-2xl border border-line bg-surface p-3 md:rounded-lg">
      <p className="text-meta text-muted">
        Lets Apple Shortcuts (Siri, share sheet, Action button) add tasks. Send a POST to the address below with your key in an{' '}
        <code className="text-ink">x-api-key</code> header.
      </p>
      <button onClick={() => copy(CAPTURE_URL)} className="w-full truncate rounded-lg bg-surface-2 px-3 py-2 text-left font-mono text-[12px] text-accent">
        {CAPTURE_URL}
      </button>

      {fresh && (
        <div className="rounded-xl border border-accent/40 bg-accent/10 p-3">
          <div className="text-[13px] font-semibold text-accent">Copy this key now: it won’t be shown again</div>
          <button onClick={() => copy(fresh)} className="mt-2 w-full rounded-lg bg-surface-2 px-3 py-2 text-left font-mono text-[12px] break-all">
            {fresh}
          </button>
          <div className="mt-2 flex gap-2">
            <Button variant="primary" onClick={() => copy(fresh)}>
              Copy key
            </Button>
            <Button onClick={() => setFresh(null)}>Done</Button>
          </div>
        </div>
      )}

      <div className="divide-y divide-line">
        {(keys.data ?? []).map((k) => (
          <div key={k.id} className="flex min-h-11 items-center gap-2 py-1">
            <div className="min-w-0 flex-1">
              <div className={k.revoked_at ? 'text-dim line-through' : ''}>{k.name}</div>
              <div className="text-meta text-dim">
                Created {format(parseISO(k.created_at), 'MMM d')}
                {k.last_used_at && ` · last used ${format(parseISO(k.last_used_at), 'MMM d, h:mm a')}`}
                {k.revoked_at && ' · revoked'}
              </div>
            </div>
            {!k.revoked_at && (
              <Button variant="danger" onClick={() => void revoke(k)}>
                Revoke
              </Button>
            )}
          </div>
        ))}
        {keys.isError && <div className="py-2 text-meta text-muted">Keys can only be managed while online.</div>}
      </div>

      <div className="flex gap-2">
        <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Key name" />
        <Button variant="primary" disabled={busy} onClick={() => void create()}>
          New key
        </Button>
      </div>
    </div>
  )
}
