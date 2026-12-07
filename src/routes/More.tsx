import { Link } from 'react-router'
import {
  IconArchive,
  IconBoard,
  IconChevronRight,
  IconDashboard,
  IconReview,
  IconMeals,
  IconWorkout,
  IconTravel,
  IconFolder,
  IconSearch,
  IconSettings,
  IconUsers,
  IconWeek,
} from '@/components/icons'
import { Page, PageHeader } from '@/components/ui'

const GROUPS = [
  [
    { to: '/week', label: 'Week', hint: 'Plan the next 7 days', icon: IconWeek },
    { to: '/board', label: 'Board', hint: 'Everything by status', icon: IconBoard },
    { to: '/projects', label: 'Projects', hint: 'Bigger efforts', icon: IconFolder },
    { to: '/follow-ups', label: 'Follow-ups', hint: 'Who owes what', icon: IconUsers },
  ],
  [
    { to: '/meals', label: 'Meals', hint: 'Recipes and the week’s plan', icon: IconMeals },
    { to: '/workouts', label: 'Workouts', hint: 'Plan the week’s training', icon: IconWorkout },
    { to: '/travel', label: 'Travel', hint: 'Trips, bookings and packing', icon: IconTravel },
    { to: '/review', label: 'Weekly review', hint: 'The Sunday reset', icon: IconReview },
    { to: '/dashboard', label: 'Dashboard', hint: 'The kitchen screen for your iPad', icon: IconDashboard },
  ],
  [
    { to: '/search', label: 'Search', icon: IconSearch },
    { to: '/trash', label: 'Archive & Trash', icon: IconArchive },
    { to: '/settings', label: 'Settings', icon: IconSettings },
  ],
]

export default function More() {
  return (
    <Page>
      <PageHeader title="More" />
      <div className="space-y-5">
        {GROUPS.map((items, gi) => (
          <div
            key={gi}
            className="rise divide-y divide-line overflow-hidden rounded-[22px] border border-line bg-surface"
            style={{ animationDelay: `${gi * 60}ms` }}
          >
            {items.map(({ to, label, icon: Icon, ...rest }) => (
              <Link key={to} to={to} className="flex min-h-[60px] items-center gap-3.5 px-4 transition-colors active:bg-surface-2">
                <span className="flex size-9 items-center justify-center rounded-[11px] bg-surface-2 text-ink">
                  <Icon size={19} strokeWidth={2} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-medium tracking-[-0.01em]">{label}</span>
                  {'hint' in rest && <span className="block text-[12px] text-muted">{rest.hint}</span>}
                </span>
                <IconChevronRight size={16} className="text-dim" />
              </Link>
            ))}
          </div>
        ))}
      </div>
    </Page>
  )
}
