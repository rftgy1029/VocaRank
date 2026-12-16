import { useState, type FormEvent } from 'react'
import { supabase } from '../services/supabase'

export function ChangePassword({ email }: { email: string }) {
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState(false)

  async function change(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    const fields = new FormData(event.currentTarget)
    const password = String(fields.get('password'))
    if (password !== fields.get('confirm')) {
      setError('새 비밀번호가 일치하지 않아요.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { error } = await supabase.auth.updateUser({
        current_password: String(fields.get('current')),
        password,
      })
      if (error) {
        setError(
          error.code === 'same_password'
            ? '현재와 다른 비밀번호를 입력해 주세요.'
            : error.code === 'weak_password'
              ? '더 안전한 비밀번호를 입력해 주세요.'
              : '현재 비밀번호를 확인하거나 다시 로그인한 뒤 시도해 주세요.',
        )
        return
      }
      setSuccess(true)
      setEditing(false)
    } catch {
      setError('연결 상태를 확인한 뒤 다시 시도해 주세요.')
    } finally {
      setBusy(false)
    }
  }

  if (!editing)
    return (
      <>
        <button
          className="sync-now"
          onClick={() => {
            setSuccess(false)
            setError('')
            setEditing(true)
          }}
        >
          비밀번호 변경
        </button>
        {success && <p role="status">새 비밀번호로 변경했어요.</p>}
      </>
    )
  return (
    <form className="login" onSubmit={change}>
      <h3>비밀번호 변경</h3>
      <input type="hidden" name="email" autoComplete="username" value={email} />
      <label>
        현재 비밀번호
        <input type="password" name="current" autoComplete="current-password" required />
      </label>
      <label>
        새 비밀번호 (8자 이상)
        <input type="password" name="password" autoComplete="new-password" minLength={8} required />
      </label>
      <label>
        새 비밀번호 확인
        <input type="password" name="confirm" autoComplete="new-password" minLength={8} required />
      </label>
      {error && <p role="alert">{error}</p>}
      <button className="primary" disabled={busy}>
        새 비밀번호 저장
      </button>
      <button type="button" disabled={busy} onClick={() => setEditing(false)}>
        취소
      </button>
    </form>
  )
}
