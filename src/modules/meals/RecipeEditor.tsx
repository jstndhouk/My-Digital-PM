/*
  Add or edit a recipe. Ingredients are one per line (paste a whole list); we read
  amount / unit / name from each line for combining shopping lists later.
  "From a link" fills this same form from a recipe website before you save.
*/
import { useMemo, useState } from 'react'
import { create, trash, update } from '@/data/api'
import type { Recipe } from '@/data/types'
import { Panel } from '@/components/Panel'
import { Button, Field, TextInput } from '@/components/ui'
import { IconTrash, IconX } from '@/components/icons'
import { splitIngredients } from '@/lib/ingredients'
import type { ImportedRecipe } from '@/lib/recipeLd'

export type RecipeDraft = Partial<ImportedRecipe> & { source_url?: string | null }

const str = (n: number | null | undefined) => (n == null ? '' : String(n))
const toNum = (s: string) => {
  const n = Number(s)
  return s.trim() && Number.isFinite(n) ? Math.round(n) : null
}

export function RecipeEditor({ recipe, draft, onClose }: { recipe?: Recipe; draft?: RecipeDraft; onClose: () => void }) {
  const start = recipe ?? draft ?? {}
  const [name, setName] = useState(start.name ?? '')
  const [tags, setTags] = useState((start.tags ?? []).join(', '))
  const [servings, setServings] = useState(str(start.servings))
  const [prep, setPrep] = useState(str(start.prep_minutes))
  const [cook, setCook] = useState(str(start.cook_minutes))
  const [cal, setCal] = useState(str(start.calories))
  const [protein, setProtein] = useState(str(start.protein))
  const [carbs, setCarbs] = useState(str(start.carbs))
  const [fat, setFat] = useState(str(start.fat))
  const [prepAhead, setPrepAhead] = useState(recipe?.prep_ahead ?? false)
  const [ingredients, setIngredients] = useState((start.ingredients ?? []).map((i) => i.text).join('\n'))
  const [steps, setSteps] = useState(start.steps ?? '')
  const [source, setSource] = useState(start.source_url ?? '')
  const [notes, setNotes] = useState(recipe?.notes ?? '')

  const parsed = useMemo(() => splitIngredients(ingredients), [ingredients])

  function save() {
    const values: Partial<Recipe> = {
      name: name.trim() || 'Untitled recipe',
      tags: [...new Set(tags.split(',').map((t) => t.trim().toLowerCase()).filter(Boolean))],
      servings: toNum(servings),
      prep_minutes: toNum(prep),
      cook_minutes: toNum(cook),
      calories: toNum(cal),
      protein: toNum(protein),
      carbs: toNum(carbs),
      fat: toNum(fat),
      prep_ahead: prepAhead,
      ingredients: parsed,
      steps: steps.trim() || null,
      source_url: source.trim() || null,
      notes: notes.trim() || null,
    }
    if (recipe) update('recipes', recipe.id, values)
    else create('recipes', values)
    onClose()
  }

  return (
    <Panel onClose={onClose} label={recipe ? 'Edit recipe' : 'New recipe'}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          save()
        }}
        className="flex h-full flex-col"
      >
        <div className="flex items-center gap-2 px-4 pt-3 pb-2">
          <div className="min-w-0 flex-1 text-meta font-medium tracking-wide text-dim uppercase">{recipe ? 'Edit recipe' : 'New recipe'}</div>
          {recipe && (
            <button
              type="button"
              aria-label="Delete recipe"
              onClick={() => {
                trash('recipes', recipe.id, `Deleted “${recipe.name}”`)
                onClose()
              }}
              className="inline-flex size-11 items-center justify-center text-muted hover:text-danger md:size-8"
            >
              <IconTrash size={16} />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="Close" className="inline-flex size-11 items-center justify-center text-muted md:size-8">
            <IconX />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 pb-4">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Recipe name"
            autoFocus={!recipe && !draft}
            className="w-full bg-transparent text-[22px] font-semibold tracking-tight outline-none placeholder:text-dim md:text-lg"
          />

          <div className="grid grid-cols-3 gap-2">
            <Field label="Servings">
              <TextInput inputMode="numeric" value={servings} onChange={(e) => setServings(e.target.value)} />
            </Field>
            <Field label="Prep (min)">
              <TextInput inputMode="numeric" value={prep} onChange={(e) => setPrep(e.target.value)} />
            </Field>
            <Field label="Cook (min)">
              <TextInput inputMode="numeric" value={cook} onChange={(e) => setCook(e.target.value)} />
            </Field>
          </div>

          <Field label="Ingredients — one per line">
            <textarea
              value={ingredients}
              onChange={(e) => setIngredients(e.target.value)}
              rows={7}
              placeholder={'2 lb chicken thighs\n1 onion, chopped\n2 cloves garlic'}
              className="w-full resize-y rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[16px] outline-none placeholder:text-dim focus:border-accent/60 md:rounded-md md:py-2 md:text-card"
            />
          </Field>
          {parsed.length > 0 && (
            <div className="-mt-2 flex flex-wrap gap-1">
              {parsed.map((p, i) => (
                <span key={i} className="rounded-full bg-surface-2 px-2 py-0.5 text-meta text-muted">
                  {p.qty != null && <span className="text-dim tabular-nums">{+p.qty.toFixed(2)} {p.unit ?? ''} </span>}
                  <span className="text-ink">{p.name}</span>
                </span>
              ))}
            </div>
          )}

          <Field label="Steps">
            <textarea
              value={steps}
              onChange={(e) => setSteps(e.target.value)}
              rows={6}
              className="w-full resize-y rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-[16px] outline-none focus:border-accent/60 md:rounded-md md:py-2 md:text-card"
            />
          </Field>

          <div>
            <div className="mb-1 text-meta font-medium tracking-wide text-dim uppercase">Per serving (rough)</div>
            <div className="grid grid-cols-4 gap-2">
              <Macro label="Calories" value={cal} onChange={setCal} />
              <Macro label="Protein g" value={protein} onChange={setProtein} />
              <Macro label="Carbs g" value={carbs} onChange={setCarbs} />
              <Macro label="Fat g" value={fat} onChange={setFat} />
            </div>
          </div>

          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-surface-2 p-3 md:rounded-md md:p-2.5">
            <input type="checkbox" checked={prepAhead} onChange={(e) => setPrepAhead(e.target.checked)} className="mt-0.5 size-5 accent-[var(--color-accent)] md:size-4" />
            <span>
              <span className="block font-medium">Prep ahead on Sunday</span>
              <span className="block text-meta text-muted">Shows up on the Sunday batch-prep list when it’s on the plan.</span>
            </span>
          </label>

          <Field label="Tags (comma separated)">
            <TextInput value={tags} onChange={(e) => setTags(e.target.value)} placeholder="dinner, quick, chicken" />
          </Field>
          <Field label="Link">
            <TextInput value={source} onChange={(e) => setSource(e.target.value)} placeholder="https://…" />
          </Field>
          <Field label="Notes">
            <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Double the garlic" />
          </Field>
        </div>

        <div className="flex gap-2 border-t border-line px-4 py-3 pb-[max(12px,env(safe-area-inset-bottom))]">
          <Button type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" className="ml-auto px-5">
            {recipe ? 'Save' : 'Add recipe'}
          </Button>
        </div>
      </form>
    </Panel>
  )
}

function Macro({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block">
      <span className="mb-0.5 block text-[11px] text-dim">{label}</span>
      <TextInput inputMode="numeric" value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  )
}
