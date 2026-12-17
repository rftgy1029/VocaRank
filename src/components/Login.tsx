import { useEffect, useEffectEvent, useRef, useState } from 'react'
import { canUsePasskeys, passkeyMessage } from '../services/passkeys'
import { googleEnabled, supabase } from '../services/supabase'
import { Icon } from './Icon'

export function Login({ autoPrompt }: { autoPrompt: boolean }) {
  const supported = canUsePasskeys()
  const [view, setView] = useState<'prompt' | 'retry' | 'email'>(
    autoPrompt && supported ? 'prompt' : 'retry',
  )
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)

  const start = useEffectEvent(() => {
    if (view === 'prompt') void signIn('passkey')
  })

  useEffect(() => {
    // Start only once the page is visible. StrictMode's first mount is cleaned up
    // before the frame, so it cannot request a second WebAuthn challenge.
    const frame = requestAnimationFrame(() => start())
    return () => {
      cancelAnimationFrame(frame)
      request.current?.abort()
    }
  }, [])

  // A stalled connection must not leave the user on an empty screen forever.
  useEffect(() => {
    if (view !== 'prompt' || !busy) return
    const timeout = window.setTimeout(() => {
      request.current?.abort()
      request.current = null
      setBusy(false)
      setView('retry')
    }, 120_000)
    return () => clearTimeout(timeout)
  }, [view, busy])

  async function signIn(method: 'passkey' | 'autofill' | 'google' | FormData) {
    if (!supabase || busy) return
    const autofill = method === 'autofill'
    if (autofill && (!supported || request.current)) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    if (!autofill) {
      if (method === 'passkey') setView('prompt')
      setBusy(true)
      setError('')
    }

    try {
      const { auth } = supabase
      if (method instanceof FormData) {
        const { error } = await auth.signInWithPassword({
          email: String(method.get('email')).trim(),
          password: String(method.get('password')),
        })
        if (error) throw error
      } else if (method === 'google') {
        const { error } = await auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: window.location.origin + window.location.pathname },
        })
        if (error) throw error
      } else {
        if (
          autofill &&
          (!(await PublicKeyCredential.isConditionalMediationAvailable?.()) || signal.aborted)
        )
          return
        const { data, error } = await auth.signInWithPasskey({
          options: { signal, mediation: autofill ? 'conditional' : 'required' },
        })
        if (error) throw error
        if (!data.session) throw new Error('Missing passkey session')
      }
    } catch (error) {
      if (signal.aborted || autofill) return
      if (method === 'passkey') {
        setView('retry')
        if (error instanceof Error && ['NotAllowedError', 'AbortError'].includes(error.name)) return
        setError(passkeyMessage(error))
      } else {
        setError('로그인하지 못했어요. 계정과 연결 상태를 확인하세요.')
      }
    } finally {
      if (!signal.aborted) {
        request.current = null
        if (!autofill) setBusy(false)
      }
    }
  }

  if (view === 'prompt') {
    return <main className="auth-screen" aria-label="패스키 인증 중" aria-busy="true" />
  }

  return (
    <main className="auth-screen">
      {view === 'retry' ? (
        <div className="auth-retry">
          {supported ? (
            <button className="primary" onClick={() => signIn('passkey')} disabled={busy}>
              <Icon name="passkey" /> 패스키로 로그인
            </button>
          ) : (
            <p>이 브라우저에서는 패스키를 사용할 수 없어요.</p>
          )}
          {error && <p role="alert">{error}</p>}
          <button
            className={supported ? 'auth-link' : 'primary'}
            onClick={() => {
              setError('')
              setView('email')
            }}
          >
            이메일로 로그인
          </button>
        </div>
      ) : (
        <form
          className="login sign-in"
          onSubmit={(event) => {
            event.preventDefault()
            void signIn(new FormData(event.currentTarget))
          }}
        >
          <label>
            이메일
            <input
              type="email"
              name="email"
              autoComplete="username webauthn"
              onFocus={() => signIn('autofill')}
              required
            />
          </label>
          <label>
            비밀번호
            <input type="password" name="password" autoComplete="current-password" required />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            로그인
          </button>
          {googleEnabled && (
            <button type="button" className="sub" onClick={() => signIn('google')} disabled={busy}>
              Google로 로그인
            </button>
          )}
          {supported && (
            <button
              type="button"
              className="auth-link"
              onClick={() => signIn('passkey')}
              disabled={busy}
            >
              <Icon name="passkey" size={17} /> 패스키로 로그인
            </button>
          )}
        </form>
      )}
    </main>
  )
}
