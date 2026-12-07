import clsx from 'clsx'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useIsDesktop } from '@/lib/hooks'

/**
 * Right-side drawer on desktop, bottom sheet on phone (SPEC §5.2).
 * On phone, drag the handle down to close.
 */
export function Panel({
  onClose,
  children,
  label,
  modalOnDesktop = false,
}: {
  onClose: () => void
  children: ReactNode
  label: string
  modalOnDesktop?: boolean
}) {
  const desktop = useIsDesktop()

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [onClose])

  if (desktop && !modalOnDesktop) {
    return (
      <aside
        aria-label={label}
        className="glass-strong fixed inset-y-0 right-0 z-40 flex w-[440px] max-w-full flex-col !border-y-0 !border-r-0 shadow-float"
        style={{ animation: 'cos-slide-in .14s ease-out' }}
      >
        {children}
      </aside>
    )
  }
  if (desktop) {
    return (
      <div className="fixed inset-0 z-50 flex items-start justify-center bg-scrim pt-[12vh]" onClick={onClose}>
        <div
          role="dialog"
          aria-label={label}
          onClick={(e) => e.stopPropagation()}
          className="glass-strong flex max-h-[76vh] w-[480px] flex-col rounded-2xl shadow-float"
        >
          {children}
        </div>
      </div>
    )
  }
  return <Sheet onClose={onClose} label={label}>{children}</Sheet>
}

function Sheet({ onClose, children, label }: { onClose: () => void; children: ReactNode; label: string }) {
  const [dy, setDy] = useState(0)
  const [dragging, setDragging] = useState(false)
  const start = useRef<number | null>(null)

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-label={label}>
      <div className="absolute inset-0 bg-scrim backdrop-blur-[3px]" onClick={onClose} style={{ animation: 'cos-fade .2s' }} />
      <div
        className={clsx(
          'glass-strong absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-[30px] !border-x-0 !border-b-0 pb-safe shadow-float',
          !dragging && 'transition-transform duration-150',
        )}
        style={{ transform: `translateY(${dy}px)`, animation: 'cos-slide-up .32s cubic-bezier(.2,.9,.25,1)' }}
      >
        <div
          className="flex h-7 shrink-0 touch-none items-center justify-center"
          onPointerDown={(e) => {
            start.current = e.clientY
            setDragging(true)
            ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
          }}
          onPointerMove={(e) => {
            if (start.current !== null) setDy(Math.max(0, e.clientY - start.current))
          }}
          onPointerUp={() => {
            start.current = null
            setDragging(false)
            if (dy > 90) onClose()
            else setDy(0)
          }}
        >
          <div className="h-[5px] w-10 rounded-full bg-surface-3" />
        </div>
        {children}
      </div>
    </div>
  )
}
