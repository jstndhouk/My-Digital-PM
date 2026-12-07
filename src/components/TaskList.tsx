import { useCallback, useRef } from 'react'
import type { Task } from '@/data/types'
import { useTaskPanel } from '@/lib/hooks'
import { TaskCard } from './TaskCard'
import { SectionHeader } from './ui'

/** A stable "open this task" function so memoized cards don't re-render on every navigation. */
export function useOpenTask() {
  const { open, openId } = useTaskPanel()
  const ref = useRef(open)
  ref.current = open
  const stable = useCallback((id: string) => ref.current(id), [])
  return { open: stable, openId }
}

export function TaskList({
  tasks,
  title,
  hideArea,
  hideProject,
  right,
  empty,
}: {
  tasks: Task[]
  title?: string
  hideArea?: boolean
  hideProject?: boolean
  right?: React.ReactNode
  empty?: React.ReactNode
}) {
  const { open, openId } = useOpenTask()
  if (!tasks.length && !empty) return null
  return (
    <section>
      {title && <SectionHeader title={title} count={tasks.length} right={right} />}
      <div className="flex flex-col gap-2 md:gap-1.5">
        {tasks.map((t) => (
          <TaskCard
            key={t.id}
            task={t}
            onOpen={open}
            hideArea={hideArea}
            hideProject={hideProject}
            selected={t.id === openId}
          />
        ))}
        {!tasks.length && empty}
      </div>
    </section>
  )
}
