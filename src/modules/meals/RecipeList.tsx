// The recipe library: search, tag filter, add by typing/pasting or from a website link.
import clsx from 'clsx'
import { useMemo, useState } from 'react'
import { create, update, useRecipes } from '@/data/api'
import { getRows } from '@/data/sync'
import { notify } from '@/lib/toast'
import type { Recipe } from '@/data/types'
import { Button, Empty, TextInput } from '@/components/ui'
import { Panel } from '@/components/Panel'
import { IconX } from '@/components/icons'
import { supabase } from '@/lib/supabase'
import { RecipeEditor, type RecipeDraft } from './RecipeEditor'
import { fetchMenu, planRefresh } from './pln'

export function RecipeList() {
  const recipes = useRecipes()
  const [q, setQ] = useState('')
  const [tag, setTag] = useState<string | null>(null)
  const [editing, setEditing] = useState<Recipe | 'new' | RecipeDraft | null>(null)
  const [linking, setLinking] = useState(false)

  const tags = useMemo(() => [...new Set(recipes.flatMap((r) => r.tags))].sort(), [recipes])
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    return recipes.filter(
      (r) =>
        (!tag || r.tags.includes(tag)) &&
        (!needle || r.name.toLowerCase().includes(needle) || r.ingredients.some((i) => i.name.includes(needle))),
    )
  }, [recipes, q, tag])

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <TextInput value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search recipes or ingredients" className="min-w-48 flex-1" />
        <Button variant="primary" onClick={() => setEditing('new')}>
          New recipe
        </Button>
        <Button variant="outline" onClick={() => setLinking(true)}>
          From a link
        </Button>
        <PlnRefresh />
      </div>

      {tags.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {tags.map((t) => (
            <button
              key={t}
              onClick={() => setTag(tag === t ? null : t)}
              className={clsx(
                'min-h-8 rounded-full border px-3 text-[13px] md:min-h-7 md:text-meta',
                tag === t ? 'border-accent bg-accent-soft text-ink' : 'border-line bg-surface-2 text-muted hover:text-ink',
              )}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      <div className="mt-3">
        {recipes.length === 0 ? (
          <Empty>
            No recipes yet. Add one by typing it in, pasting it, or from a recipe website link.
          </Empty>
        ) : shown.length === 0 ? (
          <Empty>No recipes match.</Empty>
        ) : (
          <div className="divide-y divide-line rounded-2xl border border-line bg-surface md:rounded-lg">
            {shown.map((r) => (
              <button key={r.id} onClick={() => setEditing(r)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2 md:px-3 md:py-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.name}</div>
                  <div className="truncate text-meta text-dim">
                    {[
                      time(r),
                      r.calories != null && `${r.calories} cal`,
                      r.protein != null && `${r.protein} g protein`,
                      r.prep_ahead && 'prep ahead',
                      ...r.tags,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                </div>
                {r.ingredients.length > 0 && <span className="text-meta text-dim tabular-nums">{r.ingredients.length} items</span>}
              </button>
            ))}
          </div>
        )}
      </div>

      {linking && (
        <LinkImport
          onClose={() => setLinking(false)}
          onImported={(d) => {
            setLinking(false)
            setEditing(d)
          }}
        />
      )}
      {editing && (
        <RecipeEditor
          key={typeof editing === 'string' ? 'new' : 'id' in editing ? (editing as Recipe).id : 'draft'}
          recipe={typeof editing === 'object' && 'id' in editing ? (editing as Recipe) : undefined}
          draft={typeof editing === 'object' && !('id' in editing) ? editing : undefined}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  )
}

/** Pull in (or refresh) the Project LeanNation menu as recipes. */
function PlnRefresh() {
  const [busy, setBusy] = useState(false)
  async function run() {
    setBusy(true)
    try {
      const c = planRefresh(await fetchMenu(), getRows('recipes'))
      for (const r of c.add) create('recipes', r)
      for (const u of c.update) update('recipes', u.id, u.patch)
      const parts = [c.add.length && `added ${c.add.length}`, c.update.length && `updated ${c.update.length}`].filter(Boolean)
      notify(parts.length ? `Project LeanNation: ${parts.join(', ')}` : 'Project LeanNation menu is up to date')
    } catch (e) {
      notify((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <Button variant="outline" disabled={busy} onClick={() => void run()}>
      {busy ? 'Getting menu…' : 'Project LeanNation menu'}
    </Button>
  )
}

function time(r: Recipe): string | false {
  const t = (r.prep_minutes ?? 0) + (r.cook_minutes ?? 0)
  return t > 0 && (t >= 60 ? `${Math.floor(t / 60)} h ${t % 60 ? `${t % 60} min` : ''}`.trim() : `${t} min`)
}

async function importRecipe(url: string): Promise<RecipeDraft> {
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) throw new Error('Not signed in')
  const res = await fetch('/api/recipe-import', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ url }),
  })
  if (!(res.headers.get('content-type') ?? '').includes('json')) throw new Error('Recipe import isn’t reachable right now.')
  const body = (await res.json()) as { recipe?: RecipeDraft; message?: string }
  if (!res.ok || !body.recipe) throw new Error(body.message ?? 'Couldn’t import that page.')
  return body.recipe
}

function LinkImport({ onClose, onImported }: { onClose: () => void; onImported: (d: RecipeDraft) => void }) {
  const [url, setUrl] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  return (
    <Panel onClose={onClose} label="Recipe from a link" modalOnDesktop>
      <form
        onSubmit={async (e) => {
          e.preventDefault()
          setBusy(true)
          setMsg(null)
          try {
            onImported(await importRecipe(url.trim()))
          } catch (err) {
            setMsg((err as Error).message)
          } finally {
            setBusy(false)
          }
        }}
        className="space-y-3 p-4"
      >
        <div className="flex items-center">
          <div className="flex-1 font-semibold">Recipe from a link</div>
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>
        <p className="text-meta text-muted">Paste a recipe page’s address. You’ll get to check everything before it’s saved.</p>
        <TextInput autoFocus type="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" />
        {msg && <p className="text-meta text-danger">{msg}</p>}
        <div className="flex justify-end">
          <Button variant="primary" disabled={busy || !url.trim()}>
            {busy ? 'Reading the page…' : 'Import'}
          </Button>
        </div>
      </form>
    </Panel>
  )
}
