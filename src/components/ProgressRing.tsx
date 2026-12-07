/** Mint ring showing today's progress. Animates as tasks are completed. */
export function ProgressRing({ done, total, size = 88 }: { done: number; total: number; size?: number }) {
  const stroke = 8
  const r = (size - stroke) / 2 - 4
  const c = 2 * Math.PI * r
  const pct = total ? done / total : 0
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
      role="progressbar"
      aria-label={`${done} of ${total} done today`}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={done}
    >
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" className="stroke-surface-3" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          className="stroke-accent"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - pct)}
          opacity={pct > 0 ? 1 : 0}
          style={{ transition: 'stroke-dashoffset .5s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="text-[22px] leading-none font-semibold tracking-tight tabular-nums">
          {done}
          <span className="text-[14px] text-dim">/{total}</span>
        </div>
        <div className="mt-1 text-[9px] font-semibold tracking-[0.14em] text-muted uppercase">done</div>
      </div>
    </div>
  )
}
