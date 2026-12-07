/*
  Drag-and-drop helpers (dnd-kit). Only imported by Week and Board, so the library
  is downloaded only when those views are opened.
*/
import {
  DndContext,
  DragOverlay,
  MouseSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core'
import clsx from 'clsx'
import { useState, type ReactNode } from 'react'
import type { Task } from '@/data/types'
import { TaskCard } from './TaskCard'

export function TaskDnd({
  tasks,
  onDrop,
  onDropOther,
  renderOther,
  children,
}: {
  tasks: Task[]
  onDrop: (task: Task, zoneId: string) => void
  /** Things that aren't tasks (e.g. workouts on the Week view), dragged with <Draggable>. */
  onDropOther?: (id: string, zoneId: string) => void
  renderOther?: (id: string) => ReactNode
  children: ReactNode
}) {
  const [active, setActive] = useState<Task | null>(null)
  const [other, setOther] = useState<string | null>(null)
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    // Phone: press and hold briefly to pick a card up, so normal scrolling still works.
    useSensor(TouchSensor, { activationConstraint: { delay: 220, tolerance: 8 } }),
  )
  function end(e: DragEndEvent) {
    setActive(null)
    setOther(null)
    if (!e.over) return
    const task = tasks.find((t) => t.id === e.active.id)
    if (task) onDrop(task, String(e.over.id))
    else onDropOther?.(String(e.active.id), String(e.over.id))
  }
  return (
    <DndContext
      sensors={sensors}
      onDragStart={(e) => {
        const task = tasks.find((t) => t.id === e.active.id) ?? null
        setActive(task)
        setOther(task ? null : String(e.active.id))
      }}
      onDragEnd={end}
      onDragCancel={() => {
        setActive(null)
        setOther(null)
      }}
    >
      {children}
      <DragOverlay dropAnimation={null}>
        {active && (
          <div className="rotate-1 shadow-float">
            <TaskCard task={active} onOpen={() => {}} swipe={false} />
          </div>
        )}
        {other && renderOther && <div className="rotate-1 shadow-float">{renderOther(other)}</div>}
      </DragOverlay>
    </DndContext>
  )
}

export function DraggableTask({
  task,
  onOpen,
  selected,
  hideArea,
  hideProject,
  hideDate,
  compact,
}: {
  task: Task
  onOpen: (id: string) => void
  selected?: boolean
  hideArea?: boolean
  hideProject?: boolean
  hideDate?: boolean
  compact?: boolean
}) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id: task.id })
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={clsx(isDragging && 'opacity-30')}>
      <TaskCard task={task} onOpen={onOpen} swipe={false} selected={selected} hideArea={hideArea} hideProject={hideProject} hideDate={hideDate} compact={compact} />
    </div>
  )
}

export function DropZone({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const { setNodeRef, isOver } = useDroppable({ id })
  return (
    <div ref={setNodeRef} className={clsx(className, 'transition-colors', isOver && 'bg-accent/5 ring-1 ring-accent/40')}>
      {children}
    </div>
  )
}

/** Drag anything that isn't a task (its drop is handled by TaskDnd's onDropOther). */
export function Draggable({ id, className, children }: { id: string; className?: string; children: ReactNode }) {
  const { setNodeRef, listeners, attributes, isDragging } = useDraggable({ id })
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={clsx(className, isDragging && 'opacity-30')}>
      {children}
    </div>
  )
}
