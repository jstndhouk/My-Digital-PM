import clsx from 'clsx'
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'

export function Button({
  variant = 'ghost',
  className,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'outline' | 'danger' }) {
  return (
    <button
      {...rest}
      className={clsx(
        'inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md px-3 text-[13px] font-medium transition-colors disabled:opacity-40 md:min-h-8',
        variant === 'primary' && 'bg-accent font-semibold text-on-accent hover:brightness-110 active:scale-[0.97]',
        variant === 'ghost' && 'text-muted hover:bg-surface-3 hover:text-ink',
        variant === 'outline' && 'border border-line-strong bg-surface-2 text-ink hover:bg-surface-3',
        variant === 'danger' && 'text-danger hover:bg-danger/10',
        className,
      )}
    />
  )
}

export function IconButton({ className, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      aria-label={label}
      title={label}
      {...rest}
      className={clsx(
        'inline-flex size-11 shrink-0 items-center justify-center rounded-md text-muted hover:bg-surface-3 hover:text-ink md:size-8',
        className,
      )}
    />
  )
}

export function TextInput({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={clsx(
        'h-12 w-full rounded-xl border border-line bg-surface-2 px-3.5 outline-none transition-colors placeholder:text-dim focus:border-accent/60 focus:bg-surface-2 md:h-8 md:rounded-md',
        className,
      )}
    />
  )
}

export function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...rest}
      className={clsx(
        'h-12 w-full min-w-0 rounded-xl border border-line bg-surface-2 px-2.5 outline-none focus:border-accent/60 md:h-8 md:rounded-md',
        className,
      )}
    >
      {children}
    </select>
  )
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={clsx('block min-w-0', className)}>
      <span className="mb-1 block text-meta font-medium tracking-wide text-dim uppercase">{label}</span>
      {children}
    </label>
  )
}

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  className,
}: {
  value: T
  options: { value: T; label: ReactNode; className?: string }[]
  onChange: (v: T) => void
  className?: string
}) {
  return (
    <div className={clsx('flex rounded-xl border border-line bg-surface-2 p-1 md:rounded-md md:p-0.5', className)}>
      {options.map((o) => (
        <button
          type="button"
          key={o.value}
          onClick={() => onChange(o.value)}
          aria-pressed={value === o.value}
          className={clsx(
            'min-h-10 flex-1 rounded-lg px-2 text-[13px] font-medium transition-all md:min-h-7 md:rounded',
            value === o.value ? 'bg-surface text-ink shadow-press ring-1 ring-line' : 'text-muted hover:text-ink',
            o.className,
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function SectionHeader({ title, count, right }: { title: string; count?: number; right?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 px-1 pt-6 pb-2 md:pt-4 md:pb-1.5">
      <h2 className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{title}</h2>
      {count !== undefined && (
        <span className="rounded-full bg-surface-2 px-1.5 text-[10px] leading-4 font-semibold text-muted tabular-nums">{count}</span>
      )}
      <div className="ml-auto">{right}</div>
    </div>
  )
}

export function PageHeader({ title, subtitle, right }: { title: ReactNode; subtitle?: ReactNode; right?: ReactNode }) {
  return (
    <header className="rise flex items-end gap-3 pt-5 pb-3 md:items-center md:pt-0 md:pb-2">
      <div className="min-w-0">
        <h1 className="truncate text-[34px] leading-tight font-semibold tracking-[-0.035em] md:text-lg md:tracking-tight">{title}</h1>
        {subtitle && <div className="mt-0.5 text-[13px] text-muted md:text-meta">{subtitle}</div>}
      </div>
      <div className="ml-auto flex items-center gap-1">{right}</div>
    </header>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-line-strong bg-surface px-5 py-8 text-center text-muted md:rounded-lg md:py-6">
      {children}
    </div>
  )
}

export function Page({ children, wide }: { children: ReactNode; wide?: boolean }) {
  return (
    <div className={clsx('mx-auto w-full px-4 pb-6 md:px-6 md:py-5', wide ? 'max-w-none' : 'max-w-3xl')}>{children}</div>
  )
}
