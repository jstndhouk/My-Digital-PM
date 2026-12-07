import clsx from 'clsx'
import { subDays } from 'date-fns'
import { useMemo, useState } from 'react'
import { completeTask, update, useAreas, useProjects, useTasks } from '@/data/api'
import { notify } from '@/lib/toast'
import { STATUSES, STATUS_LABEL, type Task, type TaskStatus } from '@/data/types'
import { DraggableTask, DropZone, TaskDnd } from '@/components/dnd'
import { IconChevronDown, IconChevronRight } from '@/components/icons'
import { useOpenTask } from '@/components/TaskList'
import { Page, PageHeader, Segmented } from '@/components/ui'
import { useLocalPref } from '@/lib/hooks'

type LaneBy = 'area' | 'project'
const NONE = 'none'

export default function Board() {
  const tasks = useTasks()
  const areas = useAreas()
  const projects = useProjects()
  const [laneBy, setLaneBy] = useLocalPref<LaneBy>('cos-board-lanes', 'area')
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  const { open, openId } = useOpenTask()

  const visible = useMemo(() => {
    const cutoff = subDays(new Date(), 14).toISOString()
    return tasks.filter((t) => t.status !== 'done' || (t.completed_at ?? '') >= cutoff)
  }, [tasks])

  const lanes = useMemo(() => {
    const defs =
      laneBy === 'area'
        ? areas.map((a) => ({ id: a.id, name: a.name, color: a.color }))
        : projects.filter((p) => p.status === 'active').map((p) => ({ id: p.id, name: p.name, color: undefined as string | undefined }))
    const all = [...defs, { id: NONE, name: laneBy === 'area' ? 'No area' : 'No project', color: undefined }]
    const key = (t: Task) => (laneBy === 'area' ? t.area_id : t.project_id) ?? NONE
    const known = new Set(all.map((l) => l.id))
    return all
      .map((l) => ({
        ...l,
        tasks: visible.filter((t) => {
          const k = key(t)
          return k === l.id || (l.id === NONE && !known.has(k))
        }),
      }))
      .filter((l) => l.tasks.length > 0 || l.id !== NONE)
  }, [laneBy, areas, projects, visible])

  function onDrop(task: Task, zone: string) {
    const [laneId, status] = zone.split('|') as [string, TaskStatus]
    const patch: Partial<Task> = {}
    if (status !== task.status) {
      patch.status = status
      patch.completed_at = status === 'done' ? new Date().toISOString() : null
    }
    const lane = laneId === NONE ? null : laneId
    if (laneBy === 'area' && lane !== task.area_id) patch.area_id = lane
    if (laneBy === 'project' && lane !== task.project_id) patch.project_id = lane
    if (patch.status === 'done') {
      // Completing goes through completeTask so repeating tasks get their next copy.
      const { status: _s, completed_at: _c, ...rest } = patch
      notify(`Completed “${task.title}”`, completeTask(task, rest))
    } else if (Object.keys(patch).length) update('tasks', task.id, patch)
  }

  return (
    <Page wide>
      <PageHeader
        title="Board"
        right={
          <Segmented<LaneBy>
            value={laneBy}
            onChange={setLaneBy}
            options={[
              { value: 'area', label: 'By area' },
              { value: 'project', label: 'By project' },
            ]}
            className="w-52"
          />
        }
      />
      <TaskDnd tasks={visible} onDrop={onDrop}>
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <div className="min-w-[1000px]">
            <div className="sticky top-0 z-10 grid grid-cols-5 gap-2 bg-canvas pb-1">
              {STATUSES.map((s) => (
                <div key={s} className="px-1 text-meta font-semibold tracking-wider text-muted uppercase">
                  {STATUS_LABEL[s]}
                  {s === 'done' && <span className="ml-1 font-normal normal-case text-dim">(14 days)</span>}
                </div>
              ))}
            </div>
            {lanes.map((lane) => {
              const isCollapsed = collapsed[lane.id]
              return (
                <section key={lane.id} className="mt-3">
                  <button
                    onClick={() => setCollapsed({ ...collapsed, [lane.id]: !isCollapsed })}
                    className="mb-1 flex min-h-9 items-center gap-1.5 px-1 text-[13px] font-semibold"
                  >
                    {isCollapsed ? <IconChevronRight size={14} /> : <IconChevronDown size={14} />}
                    {lane.color && <span className="size-2 rounded-full" style={{ background: lane.color }} />}
                    {lane.name}
                    <span className="font-normal text-dim">{lane.tasks.filter((t) => t.status !== 'done').length}</span>
                  </button>
                  {!isCollapsed && (
                    <div className="grid grid-cols-5 gap-2">
                      {STATUSES.map((s) => (
                        <DropZone
                          key={s}
                          id={`${lane.id}|${s}`}
                          className={clsx('flex min-h-16 flex-col gap-1.5 rounded-lg border border-line/60 bg-surface/40 p-1.5')}
                        >
                          {lane.tasks
                            .filter((t) => t.status === s)
                            .map((t) => (
                              <DraggableTask
                                key={t.id}
                                task={t}
                                onOpen={open}
                                selected={t.id === openId}
                                hideArea={laneBy === 'area'}
                                hideProject={laneBy === 'project'}
                              />
                            ))}
                        </DropZone>
                      ))}
                    </div>
                  )}
                </section>
              )
            })}
          </div>
        </div>
      </TaskDnd>
    </Page>
  )
}
