/*
  The ⌥Space floating capture box (Mac app only). Type, Enter, gone.
  Shares the signed-in session and offline queue with the main window.
*/
import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useCapture } from '@/data/capture'
import { CapturePreview } from '@/components/CapturePreview'
import { Logo } from '@/components/Logo'
import { useSignedIn } from '@/lib/auth'
import { hideThisWindow } from '@/lib/desktop'

export default function CaptureWindow() {
  const signedIn = useSignedIn()
  const { parse, commit } = useCapture()
  const [text, setText] = useState('')
  const [done, setDone] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const typed = useDeferredValue(text)
  const parsed = useMemo(() => (typed.trim() ? parse(typed) : null), [typed, parse])

  useEffect(() => {
    // The window itself is see-through; only the card is drawn.
    document.documentElement.style.background = 'transparent'
    document.body.style.background = 'transparent'
    const open = () => {
      setText('')
      setDone(null)
      setTimeout(() => input.current?.focus(), 10)
    }
    addEventListener('cos:capture-open', open)
    input.current?.focus()
    return () => removeEventListener('cos:capture-open', open)
  }, [])

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!text.trim()) return void hideThisWindow()
    const msg = commit(parse(text))
    if (!msg) return
    setDone(msg)
    setText('')
    setTimeout(() => {
      setDone(null)
      void hideThisWindow()
    }, 650)
  }

  return (
    <div className="flex h-screen items-start justify-center p-3" onKeyDown={(e) => e.key === 'Escape' && void hideThisWindow()}>
      <form
        onSubmit={submit}
        data-tauri-drag-region
        className="glass-strong w-full overflow-hidden rounded-[22px] shadow-float"
        style={{ animation: 'cos-rise .16s cubic-bezier(.2,.8,.2,1)' }}
      >
        <div className="flex items-center gap-3 px-4" data-tauri-drag-region>
          <Logo className="size-7 shrink-0" />
          {signedIn ? (
            <input
              ref={input}
              autoFocus
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={done ? '' : 'Capture… try “call Tom fri #follow !high” or “buy milk @kroger”'}
              className="h-16 min-w-0 flex-1 bg-transparent text-[20px] font-medium tracking-[-0.01em] outline-none placeholder:text-[15px] placeholder:font-normal placeholder:text-dim"
            />
          ) : (
            <div className="h-16 flex-1 content-center text-[14px] text-muted">Open Chief of Stuff and sign in first.</div>
          )}
          {done ? (
            <span className="shrink-0 text-[13px] font-medium text-accent" style={{ animation: 'cos-pop .3s' }}>
              ✓ {done}
            </span>
          ) : (
            <kbd className="shrink-0 rounded-md border border-line-strong px-1.5 text-[11px] text-dim">↵</kbd>
          )}
        </div>
        {parsed && parsed.tokens.length > 0 && <CapturePreview parsed={parsed} className="border-t border-line px-4 py-2.5" />}
      </form>
    </div>
  )
}
