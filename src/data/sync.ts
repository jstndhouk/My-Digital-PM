/*
  The sync engine. How the app stays instant:

  1. Every table is one TanStack Query cache entry (queryKey = [tableName]) holding all its rows.
     The whole cache is saved to IndexedDB, so the app opens from it with no network.
  2. Every write is applied to the cache first (optimistic), then sent to Supabase.
     Writes run one at a time in order (scope 'sync'); offline they pause, are saved
     with the cache, and resume when the connection returns — even after a reload.
  3. Supabase Realtime pushes changes from other devices straight into the cache.
  4. Rows with a write still waiting are never overwritten by server data, so
     a slow refetch or realtime echo can't undo something you just did.
*/
import { MutationObserver, QueryClient, type Mutation } from '@tanstack/react-query'
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import { del, get, set } from 'idb-keyval'
import { supabase } from '@/lib/supabase'
import { TABLES, type TableName, type Tables } from './types'
import { notify } from '@/lib/toast'

const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30

export type WriteVars =
  | { op: 'insert'; table: TableName; id: string; row: Record<string, unknown> }
  | { op: 'update'; table: TableName; id: string; patch: Record<string, unknown> }
  | { op: 'destroy'; table: TableName; id: string }

type Row = { id: string; updated_at?: string }

function isNetworkError(err: unknown): boolean {
  const e = err as { code?: string; message?: string } | undefined
  if (!e) return false
  return !e.code && /fetch|network|load failed|timeout|offline/i.test(e.message ?? '')
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      networkMode: 'offlineFirst',
      gcTime: THIRTY_DAYS,
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: 2,
    },
  },
})

// ───────────── local cache helpers ─────────────

export function getRows<T extends TableName>(table: T): Tables[T][] {
  return queryClient.getQueryData<Tables[T][]>([table]) ?? []
}

function setRows(table: TableName, fn: (rows: Row[]) => Row[]) {
  queryClient.setQueryData<Row[]>([table], (rows) => fn(rows ?? []))
}

/** Ids of rows in `table` that have a write not yet confirmed by the server. */
function pendingIds(table: TableName): Set<string> {
  const ids = new Set<string>()
  for (const m of queryClient.getMutationCache().getAll()) {
    const v = m.state.variables as WriteVars | undefined
    if (m.state.status === 'pending' && v?.table === table) ids.add(v.id)
  }
  return ids
}

function applyLocal(v: WriteVars) {
  setRows(v.table, (rows) => {
    if (v.op === 'destroy') return rows.filter((r) => r.id !== v.id)
    const i = rows.findIndex((r) => r.id === v.id)
    if (v.op === 'insert') {
      if (i >= 0) return rows
      return [...rows, v.row as Row]
    }
    if (i < 0) return rows
    const next = rows.slice()
    next[i] = { ...rows[i], ...v.patch }
    return next
  })
}

// ───────────── writes ─────────────

queryClient.setMutationDefaults(['write'], {
  scope: { id: 'sync' },
  networkMode: 'online',
  retry: (count, err) => isNetworkError(err) && count < 20,
  retryDelay: (n) => Math.min(1000 * 2 ** n, 30_000),
  mutationFn: async (v: WriteVars) => {
    const q = supabase.from(v.table)
    const { error } =
      v.op === 'insert'
        ? await q.upsert(v.row, { onConflict: 'id', ignoreDuplicates: true })
        : v.op === 'update'
          ? await q.update(v.patch).eq('id', v.id)
          : await q.delete().eq('id', v.id)
    if (error) throw error
  },
  onMutate: (v: WriteVars) => {
    applyLocal(v)
  },
  onError: (err, v: WriteVars) => {
    console.error('Write failed', v, err)
    notify(`Couldn't save change: ${(err as Error).message}`)
    // Re-sync this table from the server so the screen shows the truth.
    void queryClient.invalidateQueries({ queryKey: [v.table] })
  },
})

/** Queue a write. Applies instantly to the screen; syncs in the background. */
export function write(v: WriteVars) {
  const observer = new MutationObserver<void, Error, WriteVars>(queryClient, { mutationKey: ['write'] })
  observer.mutate(v).catch(() => {
    /* handled in onError */
  })
}

// ───────────── reads ─────────────

export async function fetchTable<T extends TableName>(table: T): Promise<Tables[T][]> {
  const PAGE = 1000
  const rows: Row[] = []
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await supabase
      .from(table)
      .select('*')
      .order('id')
      .range(from, from + PAGE - 1)
    if (error) throw error
    rows.push(...(data as Row[]))
    if (data.length < PAGE) break
  }
  // Keep local versions of rows with unsynced writes.
  const pending = pendingIds(table)
  if (pending.size) {
    const byId = new Map(rows.map((r) => [r.id, r]))
    for (const r of getRows(table) as Row[]) if (pending.has(r.id)) byId.set(r.id, r)
    return [...byId.values()] as Tables[T][]
  }
  return rows as Tables[T][]
}

// ───────────── realtime ─────────────

export function startRealtime(): () => void {
  const channel = supabase.channel('cos-sync')
  for (const table of TABLES) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => {
      const newRow = payload.new as Row | undefined
      const oldRow = payload.old as Row | undefined
      const id = newRow?.id ?? oldRow?.id
      if (!id || pendingIds(table).has(id)) return
      setRows(table, (rows) => {
        if (payload.eventType === 'DELETE') return rows.filter((r) => r.id !== id)
        const i = rows.findIndex((r) => r.id === id)
        if (i < 0) return [...rows, newRow!]
        if ((rows[i].updated_at ?? '') > (newRow!.updated_at ?? '')) return rows
        const next = rows.slice()
        next[i] = newRow!
        return next
      })
    })
  }
  let connectedBefore = false
  channel.subscribe((status) => {
    // After a dropped connection, catch up on anything missed.
    // (Skip the first connect: the normal startup load already covers it.)
    if (status === 'SUBSCRIBED') {
      if (connectedBefore) void queryClient.invalidateQueries()
      connectedBefore = true
    }
  })
  return () => {
    void supabase.removeChannel(channel)
  }
}

// ───────────── persistence (IndexedDB) ─────────────

const basePersister = createAsyncStoragePersister({
  storage: { getItem: get, setItem: set, removeItem: del },
  key: 'cos-cache',
  throttleTime: 300,
})

/**
 * Writes that were mid-flight when the app closed are saved as "pending".
 * Mark them paused on restore so they resume and actually get sent.
 */
export const persister: Persister = {
  ...basePersister,
  restoreClient: async () => {
    const client = (await basePersister.restoreClient()) as PersistedClient | undefined
    for (const m of client?.clientState.mutations ?? []) {
      if (m.state.status === 'pending') m.state.isPaused = true
    }
    return client
  },
}

export const persistOptions = {
  persister,
  maxAge: THIRTY_DAYS,
  buster: 'v1',
  dehydrateOptions: {
    shouldDehydrateMutation: (m: Mutation) => m.state.status === 'pending',
  },
}

export async function clearLocalData() {
  queryClient.clear()
  await basePersister.removeClient()
}
