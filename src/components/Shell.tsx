import { useIsMutating } from '@tanstack/react-query'
import clsx from 'clsx'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { NavLink, Route, Routes, useLocation } from 'react-router'
import { useTasks } from '@/data/api'
import { LookupProvider } from '@/data/lookups'
import { syncTimeZone } from '@/data/settings'
import { clearBadge } from '@/lib/push'
import { isDesktop } from '@/lib/desktop'
import { startRealtime } from '@/data/sync'
import { DEMO } from '@/dev/flag'
import { useIsDesktop, useOnline, useTaskPanel } from '@/lib/hooks'
import * as R from '@/routes'
import {
  IconArchive,
  IconBoard,
  IconCart,
  IconCloudOff,
  IconDashboard,
  IconReview,
  IconMeals,
  IconWorkout,
  IconTravel,
  IconFolder,
  IconInbox,
  IconMore,
  IconPlus,
  IconSearch,
  IconSettings,
  IconToday,
  IconUsers,
  IconWeek,
} from './icons'
import { KeyboardLayer } from './Keyboard'
import { Logo } from './Logo'
import { QuickAdd } from './QuickAdd'
import { Toasts } from './Toasts'
import { useOpenTask } from './TaskList'

const CommandBar = lazy(() => import('./CommandBar'))

export function Shell() {
  const desktop = useIsDesktop()
  const location = useLocation()
  const { openId, close } = useTaskPanel()
  const { open } = useOpenTask()
  const [adding, setAdding] = useState(false)
  const [commanding, setCommanding] = useState(false)
  const storeMode = location.pathname.endsWith('/go')
  const kiosk = location.pathname === '/dashboard'
  const bare = storeMode || kiosk // full-screen views: no sidebar, no dock

  useEffect(() => (DEMO ? undefined : startRealtime()), [])
  useEffect(() => {
    if (!DEMO) void syncTimeZone().catch(() => {})
    clearBadge()
    const onVis = () => document.visibilityState === 'visible' && clearBadge()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  useEffect(() => R.preloadRoutes(), [])

  const startAdd = useCallback(() => flushSync(() => setAdding(true)), []) // sync render keeps iOS keyboard opening
  const startCommand = useCallback(() => setCommanding((v) => !v), [])

  return (
    <LookupProvider>
      <div className="glow" aria-hidden />
      <div className="relative z-10 flex h-full">
        {/* Mac app: a strip along the top to drag the window by (the window buttons sit over it) */}
        {isDesktop && <div data-tauri-drag-region className="absolute inset-x-0 top-0 z-20 h-8" />}
        {desktop && !bare && <Sidebar onAdd={startAdd} onCommand={startCommand} />}
        <main
          className={clsx(
            'min-w-0 flex-1 overflow-y-auto',
            !kiosk && 'pt-safe',
            !desktop && !bare && 'pb-[calc(env(safe-area-inset-bottom)+104px)]',
            desktop && openId && 'pr-[440px]',
          )}
        >
          <Suspense fallback={null}>
            <Routes>
              <Route path="/" element={<R.Today />} />
              <Route path="/inbox" element={<R.Inbox />} />
              <Route path="/week" element={<R.Week />} />
              <Route path="/board" element={<R.Board />} />
              <Route path="/projects" element={<R.Projects />} />
              <Route path="/projects/:id" element={<R.ProjectDetail />} />
              <Route path="/follow-ups" element={<R.FollowUps />} />
              <Route path="/shopping" element={<R.Shopping />} />
              <Route path="/shopping/:storeId" element={<R.Shopping />} />
              <Route path="/shopping/:storeId/go" element={<R.StoreMode />} />
              <Route path="/search" element={<R.Search />} />
              <Route path="/trash" element={<R.Trash />} />
              <Route path="/more" element={<R.More />} />
              <Route path="/settings" element={<R.Settings />} />
              <Route path="/dashboard" element={<R.Dashboard />} />
              <Route path="/review" element={<R.Review />} />
              <Route path="/meals" element={<R.Meals />} />
              <Route path="/workouts" element={<R.Workouts />} />
              <Route path="/travel" element={<R.Travel />} />
              <Route path="/travel/:id" element={<R.TripDetail />} />
              <Route path="*" element={<R.Today />} />
            </Routes>
          </Suspense>
        </main>
        {!desktop && !bare && <TabBar onAdd={startAdd} />}
      </div>
      {openId && (
        <Suspense fallback={null}>
          <R.TaskEditor id={openId} onClose={close} onOpen={open} />
        </Suspense>
      )}
      <KeyboardLayer onNewTask={startAdd} onCommand={startCommand} />
      {commanding && (
        <Suspense fallback={null}>
          <CommandBar onClose={() => setCommanding(false)} onNewTask={startAdd} />
        </Suspense>
      )}
      {adding && <QuickAdd onClose={() => setAdding(false)} defaultToday={location.pathname === '/'} />}
      <Toasts />
    </LookupProvider>
  )
}

function useInboxCount() {
  const tasks = useTasks()
  return useMemo(() => tasks.filter((t) => t.status === 'inbox').length, [tasks])
}

function SyncStatus() {
  const online = useOnline()
  const waiting = useIsMutating({ mutationKey: ['write'] })
  if (online && !waiting) return null
  return (
    <div className="flex items-center gap-1.5 px-3 text-meta text-muted" title="Changes are saved on this device and sync automatically">
      {!online && <IconCloudOff size={12} />}
      {!online ? 'Offline' : 'Syncing'}
      {waiting > 0 && ` · ${waiting} change${waiting === 1 ? '' : 's'}`}
    </div>
  )
}

const NAV = [
  { to: '/', label: 'Today', icon: IconToday },
  { to: '/inbox', label: 'Inbox', icon: IconInbox },
  { to: '/week', label: 'Week', icon: IconWeek },
  { to: '/board', label: 'Board', icon: IconBoard },
  { to: '/projects', label: 'Projects', icon: IconFolder },
  { to: '/follow-ups', label: 'Follow-ups', icon: IconUsers },
  { to: '/shopping', label: 'Shopping', icon: IconCart },
  { to: '/meals', label: 'Meals', icon: IconMeals },
  { to: '/workouts', label: 'Workouts', icon: IconWorkout },
  { to: '/travel', label: 'Travel', icon: IconTravel },
]
const NAV2 = [
  { to: '/review', label: 'Weekly review', icon: IconReview },
  { to: '/dashboard', label: 'Dashboard', icon: IconDashboard },
  { to: '/search', label: 'Search', icon: IconSearch },
  { to: '/trash', label: 'Archive & Trash', icon: IconArchive },
  { to: '/settings', label: 'Settings', icon: IconSettings },
]

function Sidebar({ onAdd, onCommand }: { onAdd: () => void; onCommand: () => void }) {
  const inbox = useInboxCount()
  const link = ({ isActive }: { isActive: boolean }) =>
    clsx(
      'flex h-8 items-center gap-2.5 rounded-md px-2.5 text-[13px]',
      isActive ? 'bg-accent-soft text-ink [&>svg]:text-accent' : 'text-muted hover:bg-surface-2 hover:text-ink',
    )
  return (
    <nav className={clsx('glass-strong flex w-54 shrink-0 flex-col gap-0.5 !border-y-0 !border-l-0 px-2 py-3', isDesktop && 'pt-10')}>
      {/* Mac app: room for the window buttons, and a strip you can drag the window by */}
      <div className="mb-3 flex items-center gap-2 px-2">
        <Logo className="size-6" />
        <span className="text-[13px] font-semibold">Chief of Stuff</span>
      </div>
      <button
        onClick={onAdd}
        className="mb-3 flex h-8 items-center gap-2 rounded-md border border-line px-2.5 text-[13px] text-muted hover:border-accent/60 hover:text-ink"
      >
        <IconPlus size={15} className="text-accent" /> New task
        <kbd className="ml-auto text-[10px] text-dim">N</kbd>
      </button>
      <button
        onClick={onCommand}
        className="mb-3 -mt-1.5 flex h-8 items-center gap-2 rounded-md border border-line bg-surface px-2.5 text-[13px] text-dim hover:text-ink"
      >
        <IconSearch size={14} /> Search or command
        <kbd className="ml-auto text-[10px]">⌘K</kbd>
      </button>
      {NAV.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} end={to === '/'} className={link}>
          <Icon size={16} />
          {label}
          {to === '/inbox' && inbox > 0 && <span className="ml-auto text-meta text-dim">{inbox}</span>}
        </NavLink>
      ))}
      <div className="my-2 border-t border-line" />
      {NAV2.map(({ to, label, icon: Icon }) => (
        <NavLink key={to} to={to} className={link}>
          <Icon size={16} />
          {label}
        </NavLink>
      ))}
      <div className="mt-auto">
        <SyncStatus />
      </div>
    </nav>
  )
}

/** Floating glass dock with a sliding highlight and a glowing + button. */
function TabBar({ onAdd }: { onAdd: () => void }) {
  const inbox = useInboxCount()
  const { pathname } = useLocation()
  const active =
    pathname === '/' ? 0 : pathname.startsWith('/inbox') ? 1 : pathname.startsWith('/shopping') ? 3 : 4
  // 5 equal slots; the highlight slides under the active one (slot 2 is the + button).
  const tab = (i: number) =>
    clsx(
      'relative z-10 flex flex-1 flex-col items-center justify-center gap-[3px] text-[10px] font-medium tracking-wide transition-colors duration-200',
      active === i ? 'text-ink' : 'text-dim',
    )
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(10px,env(safe-area-inset-bottom))]">
      <SyncStatusBar />
      <div className="glass relative mx-auto flex h-16 max-w-md items-stretch rounded-[22px] p-1.5">
        <span
          aria-hidden
          className="absolute top-1.5 bottom-1.5 left-1.5 rounded-2xl bg-accent-soft transition-transform duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]"
          style={{ width: 'calc((100% - 12px) / 5)', transform: `translateX(${active * 100}%)` }}
        />
        <NavLink to="/" end className={tab(0)}>
          <IconToday size={22} className={active === 0 ? 'text-accent' : ''} />
          Today
        </NavLink>
        <NavLink to="/inbox" className={tab(1)}>
          <span className="relative">
            <IconInbox size={22} className={active === 1 ? 'text-accent' : ''} />
            {inbox > 0 && (
              <span className="absolute -top-1.5 -right-3 min-w-[18px] rounded-full bg-ink px-1 text-center text-[10px] leading-[18px] font-semibold text-canvas tabular-nums">
                {inbox}
              </span>
            )}
          </span>
          Inbox
        </NavLink>
        <button onClick={onAdd} className="relative z-10 flex flex-1 items-center justify-center" aria-label="New task">
          <span className="bg-accent flex size-[50px] items-center justify-center rounded-[14px] text-on-accent transition-transform active:scale-90">
            <IconPlus size={26} strokeWidth={2.6} />
          </span>
        </button>
        <NavLink to="/shopping" className={tab(3)}>
          <IconCart size={22} className={active === 3 ? 'text-accent' : ''} />
          Shopping
        </NavLink>
        <NavLink to="/more" className={tab(4)}>
          <IconMore size={22} className={active === 4 ? 'text-accent' : ''} />
          More
        </NavLink>
      </div>
    </nav>
  )
}

function SyncStatusBar() {
  const online = useOnline()
  const waiting = useIsMutating({ mutationKey: ['write'] })
  if (online) return null
  return (
    <div className="glass-strong mx-auto mb-2 flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-meta text-muted">
      <IconCloudOff size={12} /> Offline · saved here, will sync
      {waiting > 0 && ` (${waiting})`}
    </div>
  )
}
