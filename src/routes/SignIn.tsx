import { useState } from 'react'
import { sendSignInEmail, signInWithPassword, verifyCode } from '@/lib/auth'
import { Logo } from '@/components/Logo'
import { isDesktop } from '@/lib/desktop'

type Stage = 'password' | 'link' | 'sent'

const input =
  'h-11 w-full rounded-md border border-line bg-surface px-3 outline-none placeholder:text-dim focus:border-accent'
const primary = 'h-11 w-full rounded-md bg-accent font-medium text-on-accent disabled:opacity-50'

export default function SignIn() {
  const [email, setEmail] = useState(() => localStorage.getItem('cos-email') ?? '')
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [stage, setStage] = useState<Stage>('password')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(fn: () => Promise<{ error: { message: string } | null }>, next?: Stage) {
    setBusy(true)
    setError(null)
    localStorage.setItem('cos-email', email.trim())
    const { error } = await fn()
    setBusy(false)
    if (error) setError(error.message)
    else if (next) setStage(next)
  }

  const emailField = (
    <input
      type="email"
      required
      autoComplete="username"
      placeholder="you@example.com"
      value={email}
      onChange={(e) => setEmail(e.target.value)}
      className={input}
    />
  )

  return (
    <div className="flex min-h-full items-center justify-center p-6 pt-safe">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3">
          <Logo className="size-16" />
          <h1 className="text-lg font-semibold">Chief of Stuff</h1>
        </div>

        {stage === 'password' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run(() => signInWithPassword(email.trim(), password))
            }}
            className="space-y-3"
          >
            {emailField}
            <input
              type="password"
              required
              autoComplete="current-password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={input}
            />
            <button disabled={busy} className={primary}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
            {!isDesktop && (
              <button type="button" onClick={() => setStage('link')} className="h-11 w-full text-muted">
                No password yet? Email me a sign-in link
              </button>
            )}
            {isDesktop && (
              <p className="text-center text-meta text-muted">Use the password you set in Settings on your phone or the web app.</p>
            )}
          </form>
        )}

        {stage === 'link' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run(() => sendSignInEmail(email.trim()), 'sent')
            }}
            className="space-y-3"
          >
            {emailField}
            <button disabled={busy} className={primary}>
              {busy ? 'Sending…' : 'Email me a sign-in link'}
            </button>
            <button type="button" onClick={() => setStage('password')} className="h-11 w-full text-muted">
              Use password instead
            </button>
          </form>
        )}

        {stage === 'sent' && (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              void run(() => verifyCode(email.trim(), code.trim()))
            }}
            className="space-y-3"
          >
            <p className="text-center text-muted">
              Check your email and open the link on this device. Then set a password in Settings so you can sign in
              anywhere, including the iPhone app.
            </p>
            <input
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="Or enter a code, if the email has one"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className={`${input} text-center`}
            />
            {code.trim().length >= 6 && (
              <button disabled={busy} className={primary}>
                {busy ? 'Checking…' : 'Sign in with code'}
              </button>
            )}
            <button type="button" onClick={() => setStage('password')} className="h-11 w-full text-muted">
              Back
            </button>
          </form>
        )}

        {error && <p className="mt-3 text-center text-meta text-danger">{error}</p>}
      </div>
    </div>
  )
}
