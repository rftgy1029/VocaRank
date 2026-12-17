import { useEffect, useRef, useState } from 'react'
import { canUsePasskeys, passkeyMessage } from '../services/passkeys'
import { googleEnabled, supabase } from '../services/supabase'
import { Icon } from './Icon'

export function Login() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const request = useRef<AbortController | null>(null)
  const supported = canUsePasskeys()

  useEffect(() => () => request.current?.abort(), [])

  // Conditional UI offers a passkey in the email field without opening a prompt.
  // Cancel it when the user picks another login method or dismisses the dialog.
  async function signIn(method: 'passkey' | 'autofill' | 'google' | FormData) {
    if (!supabase || busy) return
    const autofill = method === 'autofill'
    if (autofill && (!supported || request.current)) return
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    if (!autofill) {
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
        const { error } = await auth.signInWithPasskey({
          options: { signal, mediation: autofill ? 'conditional' : 'optional' },
        })
        if (error) throw error
      }
    } catch (error) {
      if (signal.aborted || autofill) return
      setError(
        method === 'passkey'
          ? passkeyMessage(error)
          : '로그인하지 못했어요. 계정과 연결 상태를 확인하세요.',
      )
    } finally {
      if (!signal.aborted) {
        request.current = null
        if (!autofill) setBusy(false)
      }
    }
  }

  return (
    <form
      className="login sign-in"
      onSubmit={(event) => {
        event.preventDefault()
        void signIn(new FormData(event.currentTarget))
      }}
    >
      {supported ? (
        <>
          <button
            type="button"
            className="primary"
            onClick={() => signIn('passkey')}
            disabled={busy}
          >
            <Icon name="passkey" /> 패스키로 로그인
          </button>
          <p>처음에는 이메일로 로그인한 뒤 기록 관리에서 패스키를 등록하세요.</p>
        </>
      ) : (
        <p>이 브라우저에서는 패스키를 사용할 수 없어요. 이메일로 로그인해 주세요.</p>
      )}
      {error && <p role="alert">{error}</p>}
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
      <button className={supported ? 'sub' : 'primary'} disabled={busy}>
        로그인
      </button>
      {googleEnabled && (
        <button type="button" onClick={() => signIn('google')} disabled={busy}>
          Google로 로그인
        </button>
      )}
      <p>로그인 전 기록은 이 기기에 남아요. 로그인 후 기록 관리에서 가져올 수 있어요.</p>
    </form>
  )
}
