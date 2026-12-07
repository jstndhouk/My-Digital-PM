import { dismiss, useToasts } from '@/lib/toast'

export function Toasts() {
  const toasts = useToasts()
  if (!toasts.length) return null
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-[calc(max(10px,env(safe-area-inset-bottom))+80px)] z-[60] flex flex-col items-center gap-2 px-4 md:bottom-5">
      {toasts.map((t) => (
        <div
          key={t.id}
          className="glass-strong pointer-events-auto flex max-w-md items-center gap-3 rounded-2xl py-2 pr-2 pl-4 shadow-float"
          style={{ animation: 'cos-slide-up .15s ease-out' }}
        >
          <span className="min-w-0 truncate text-[13px]">{t.message}</span>
          {t.undo && (
            <button
              onClick={() => {
                t.undo!()
                dismiss(t.id)
              }}
              className="min-h-9 shrink-0 rounded px-3 text-[13px] font-semibold text-accent hover:bg-accent/10"
            >
              {t.actionLabel ?? 'Undo'}
            </button>
          )}
        </div>
      ))}
    </div>
  )
}
