// The review's steps, in order (SPEC §6.1).
import type { ComponentType } from 'react'
import type { Review } from '@/data/types'
import { MealsStep, ReflectStep, ScheduleStep, WorkoutsStep } from './StepsPlan'
import { FollowUpsStep, InboxStep, OverdueStep, ProjectsStep } from './StepsTasks'

export interface Step {
  key: string
  title: string
  hint: string
  Body: ComponentType<{ review: Review }>
}

export const STEPS: Step[] = [
  { key: 'inbox', title: 'Clear the Inbox', hint: 'Give each item a place. Tap a task to add an area, project or date.', Body: InboxStep },
  { key: 'overdue', title: 'Overdue and slipped', hint: 'Move it, push it to the backlog, or drop it. No guilt.', Body: OverdueStep },
  { key: 'projects', title: 'Projects', hint: 'Is each one moving? Every active project needs a next action.', Body: ProjectsStep },
  { key: 'follow-ups', title: 'Follow-ups', hint: 'Who you owe, and who owes you.', Body: FollowUpsStep },
  { key: 'meals', title: 'Plan meals', hint: 'Fill in the week, then send the ingredients to the Buy list.', Body: MealsStep },
  { key: 'workouts', title: 'Plan workouts', hint: 'Put your workouts on days. Add a time if you want a block in your calendar.', Body: WorkoutsStep },
  { key: 'schedule', title: 'Schedule the week', hint: 'Give the things you’re doing next a day.', Body: ScheduleStep },
  { key: 'reflect', title: 'Reflect', hint: 'Three quick questions. Saved with this week’s review.', Body: ReflectStep },
]
