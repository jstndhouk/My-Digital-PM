// Pieces shared by the review steps: a task row with quick-action chips, and answer saving.
import clsx from 'clsx'
import type { ReactNode } from 'react'
import { setTaskDone, trash, update } from '@/data/api'
import { getRows } from '@/data/sync'
import type { ReviewAnswers, Task } from '@/data/types'
import { TaskCard } from '@/components/TaskCard'
import { useOpenTask } from '@/components/TaskList'
import { notify } from '@/lib/toast'

/** Change a task with an Undo toast. */
export function act(task: Task, patch: Partial<Task>, label: string) {
  const before = Object.fromEntries(Object.keys(patch).map((k) => [k, task[k as keyof Task]])) as Partial<Task>
  update('tasks', task.id, patch)
  notify(label, () => update('tasks', task.id, before))
}

export const doneChip = (task: Task) => ({ label: 'Done', onClick: () => setTaskDone(task, true) })
export const trashChip = (task: Task) => ({ label: 'Drop', onClick: () => trash('tasks', task.id, `Dropped “${task.title}”`), danger: true })

export interface Chip {
  label: string
  onClick: () => void
  danger?: boolean
  active?: boolean
}

/** A task card (tap to open the editor) with a row of one-tap actions under it. */
export function ReviewTask({ task, chips, hideProject }: { task: Task; chips: Chip[]; hideProject?: boolean }) {
  const { open, openId } = useOpenTask()
  return (
    <div>
      <TaskCard task={task} onOpen={open} selected={task.id === openId} hideProject={hideProject} swipe={false} />
      <div className="flex flex-wrap gap-1.5 pt-1.5 pb-2 pl-3 md:gap-1 md:pt-1 md:pb-1.5 md:pl-9">
        {chips.map((c) => (
          <button
            key={c.label}
            onClick={c.onClick}
            className={clsx(
              'min-h-9 rounded-full border px-3 text-[13px] font-medium transition-colors md:min-h-7 md:px-2.5 md:text-meta',
              c.active
                ? 'border-accent bg-accent-soft text-ink'
                : c.danger
                  ? 'border-line text-danger hover:bg-danger/10'
                  : 'border-line-strong/50 bg-surface-2 text-muted hover:bg-surface-3 hover:text-ink',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
    </div>
  )
}

export function Stack({ children }: { children: ReactNode }) {
  return <div className="flex flex-col gap-2 md:gap-1.5">{children}</div>
}

export function AllClear({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface px-5 py-6 text-muted md:rounded-lg">
      <span className="size-2 rounded-full bg-accent" />
      {children}
    </div>
  )
}

/** Merge into the review's answers, reading the latest copy so fields don't overwrite each other. */
export function saveAnswers(reviewId: string, patch: Partial<ReviewAnswers>) {
  const latest = getRows('reviews').find((r) => r.id === reviewId)
  update('reviews', reviewId, { answers: { ...latest?.answers, ...patch } })
}
