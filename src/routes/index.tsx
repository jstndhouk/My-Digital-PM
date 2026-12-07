/*
  Every view is its own lazy-loaded chunk, which keeps the first download small.
  After the first paint we quietly preload them all, so switching views never waits.
*/
import { lazy } from 'react'

const loaders = {
  Today: () => import('./Today'),
  Inbox: () => import('./Inbox'),
  Week: () => import('./Week'),
  Board: () => import('./Board'),
  Projects: () => import('./Projects'),
  ProjectDetail: () => import('./ProjectDetail'),
  FollowUps: () => import('./FollowUps'),
  Shopping: () => import('./Shopping'),
  StoreMode: () => import('./StoreMode'),
  Search: () => import('./Search'),
  Trash: () => import('./Trash'),
  More: () => import('./More'),
  Settings: () => import('./Settings'),
  Dashboard: () => import('@/modules/dashboard/Dashboard'),
  Review: () => import('@/modules/review/Review'),
  Meals: () => import('@/modules/meals/Meals'),
  Workouts: () => import('@/modules/workouts/Workouts'),
  Travel: () => import('@/modules/travel/Travel'),
  TripDetail: () => import('@/modules/travel/TripDetail'),
  TaskEditor: () => import('@/components/TaskEditor'),
}

export const Today = lazy(loaders.Today)
export const Inbox = lazy(loaders.Inbox)
export const Week = lazy(loaders.Week)
export const Board = lazy(loaders.Board)
export const Projects = lazy(loaders.Projects)
export const ProjectDetail = lazy(loaders.ProjectDetail)
export const FollowUps = lazy(loaders.FollowUps)
export const Shopping = lazy(loaders.Shopping)
export const StoreMode = lazy(loaders.StoreMode)
export const Search = lazy(loaders.Search)
export const Trash = lazy(loaders.Trash)
export const More = lazy(loaders.More)
export const Settings = lazy(loaders.Settings)
export const Dashboard = lazy(loaders.Dashboard)
export const Review = lazy(loaders.Review)
export const Meals = lazy(loaders.Meals)
export const Workouts = lazy(loaders.Workouts)
export const Travel = lazy(loaders.Travel)
export const TripDetail = lazy(loaders.TripDetail)
export const TaskEditor = lazy(loaders.TaskEditor)

export function preloadRoutes() {
  const run = () => Object.values(loaders).forEach((l) => void l())
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 3000 })
  else setTimeout(run, 1500)
}
