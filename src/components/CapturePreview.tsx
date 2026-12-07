import clsx from 'clsx'
import { useLookups } from '@/data/lookups'
import type { Parsed, Token } from '@/lib/capture'
import { friendlyDate } from '@/lib/dates'
import { IconBlock, IconCalendar, IconCart, IconFlag, IconFolder, IconRepeat, IconUsers } from './icons'

/** Shows what the capture parser understood, as chips, while you type. */
export function CapturePreview({ parsed, className }: { parsed: Parsed | null; className?: string }) {
  const { areas } = useLookups()
  if (!parsed || !parsed.tokens.length) return null
  return (
    <div className={clsx('flex flex-wrap gap-1.5', className)} aria-live="polite">
      {parsed.kind === 'shopping' && (
        <Chip tone="teal">
          <IconCart size={12} /> Shopping{parsed.name ? `: ${parsed.name}` : ''}
        </Chip>
      )}
      {parsed.tokens.map((t, i) => (
        <TokenChip key={i} token={t} areaColor={t.kind === 'area' ? areas.get(t.id)?.color : undefined} />
      ))}
    </div>
  )
}

function TokenChip({ token: t, areaColor }: { token: Token; areaColor?: string }) {
  switch (t.kind) {
    case 'scheduled':
      return (
        <Chip tone="sky">
          <IconCalendar size={12} /> {friendlyDate(t.date)}
        </Chip>
      )
    case 'due':
      return (
        <Chip tone="rose">
          <IconFlag size={12} /> Due {friendlyDate(t.date)}
        </Chip>
      )
    case 'area':
      return (
        <Chip tone="plain">
          <span className="size-1.5 rounded-full" style={{ background: areaColor }} /> {t.name}
        </Chip>
      )
    case 'project':
      return (
        <Chip tone="plain">
          <IconFolder size={12} /> {t.name}
        </Chip>
      )
    case 'priority':
      return <Chip tone={t.value === 'high' ? 'rose' : t.value === 'med' ? 'amber' : 'sky'}>{t.value === 'med' ? 'Medium' : t.value[0].toUpperCase() + t.value.slice(1)} priority</Chip>
    case 'person':
      return (
        <Chip tone="violet">
          <IconUsers size={12} /> {t.direction === 'i_owe' ? 'I owe' : 'Waiting on'} {t.name}
          {!t.id && ' (new)'}
        </Chip>
      )
    case 'repeat':
      return (
        <Chip tone="violet">
          <IconRepeat size={12} /> {t.label}
        </Chip>
      )
    case 'store':
      return (
        <Chip tone="teal">
          <IconCart size={12} /> {t.name}
        </Chip>
      )
    case 'unknown':
      return (
        <Chip tone="warn">
          <IconBlock size={12} /> {t.raw}: {t.reason.toLowerCase()}
        </Chip>
      )
  }
}

const TONES = {
  teal: 'bg-accent/12 text-accent ring-accent/25',
  sky: 'bg-sky-400/12 text-sky-300 ring-sky-400/25',
  rose: 'bg-prio-high/12 text-prio-high ring-prio-high/25',
  amber: 'bg-prio-med/12 text-prio-med ring-prio-med/25',
  violet: 'bg-accent-2/15 text-accent-2 ring-accent-2/30',
  plain: 'bg-surface-2 text-ink ring-line',
  warn: 'bg-blocked/10 text-blocked ring-blocked/25',
}

function Chip({ tone, children }: { tone: keyof typeof TONES; children: React.ReactNode }) {
  return (
    <span
      className={`inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-[12px] font-medium ring-1 ${TONES[tone]}`}
      style={{ animation: 'cos-pop .25s cubic-bezier(.3,1.4,.5,1)' }}
    >
      {children}
    </span>
  )
}
