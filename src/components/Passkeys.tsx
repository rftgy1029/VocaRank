import { useEffect, useRef, useState } from 'react'
import type { PasskeyListItem, SupabaseClient } from '@supabase/supabase-js'
import { canUsePasskeys, passkeyMessage } from '../services/passkeys'
import { Dialog } from './Common'
import { Icon } from './Icon'

interface Props {
  auth: SupabaseClient['auth']
  onBack: () => void
}

type Edit = { id: string; action: 'rename' | 'remove' }
const date = (value: string) => new Date(value).toLocaleDateString('ko-KR')

export function Passkeys({ auth, onBack }: Props) {
  const [keys, setKeys] = useState<PasskeyListItem[]>([])
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [edit, setEdit] = useState<Edit | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const registration = useRef<AbortController | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const { data, error } = await auth.passkey.list()
        if (error) throw error
        if (active) setKeys(data ?? [])
      } catch (error) {
        if (active) setError(passkeyMessage(error))
      } finally {
        if (active) setLoading(false)
      }
    }
    void load()
    return () => {
      active = false
      registration.current?.abort()
    }
  }, [auth])

  async function save(action: 'register' | Edit, name = '') {
    if (busy || loading) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      if (action === 'register') {
        registration.current = new AbortController()
        const { data, error } = await auth.registerPasskey({
          options: { signal: registration.current.signal },
        })
        if (error) throw error
        setKeys((items) => [data, ...items])
        setNotice('등록했어요. 다음부터 패스키로 로그인할 수 있어요.')
      } else if (action.action === 'rename') {
        if (!name.trim()) {
          setError('패스키 이름을 입력해 주세요.')
          return
        }
        const { data, error } = await auth.passkey.update({
          passkeyId: action.id,
          friendlyName: name.trim(),
        })
        if (error) throw error
        setKeys((items) => items.map((item) => (item.id === action.id ? data : item)))
        setNotice('패스키 이름을 변경했어요.')
      } else {
        const { error } = await auth.passkey.delete({ passkeyId: action.id })
        if (error) throw error
        setKeys((items) => items.filter((item) => item.id !== action.id))
        setNotice('계정에서 패스키를 해제했어요.')
      }
      setEdit(null)
    } catch (error) {
      setError(passkeyMessage(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog title="패스키 관리" onDismiss={onBack}>
      <p>내 기기의 지문, 얼굴 인식, PIN 또는 보안 키로 로그인할 수 있어요.</p>
      {canUsePasskeys() ? (
        <button
          className="primary sync-now"
          disabled={loading || busy || !!edit}
          onClick={() => save('register')}
        >
          <Icon name="passkey" /> {busy && !edit ? '기기에서 인증해 주세요' : '패스키 등록'}
        </button>
      ) : (
        <p>패스키를 등록하려면 지원되는 브라우저에서 HTTPS로 접속해 주세요.</p>
      )}
      {loading && <p role="status">등록한 패스키를 확인하고 있어요.</p>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {!loading && !keys.length && !error && <p>등록한 패스키가 없어요.</p>}
      <ul className="passkeys">
        {keys.map((key) => (
          <li key={key.id}>
            <strong>{key.friendly_name || '내 패스키'}</strong>
            <p>
              등록 {date(key.created_at)}
              {key.last_used_at && ' · 최근 사용 ' + date(key.last_used_at)}
            </p>
            {edit?.id !== key.id ? (
              <div className="key-actions">
                <button
                  disabled={busy || !!edit}
                  onClick={() => setEdit({ id: key.id, action: 'rename' })}
                >
                  이름 변경
                </button>
                <button
                  disabled={busy || !!edit}
                  className="remove-key"
                  onClick={() => setEdit({ id: key.id, action: 'remove' })}
                >
                  해제
                </button>
              </div>
            ) : (
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  void save(edit, String(new FormData(event.currentTarget).get('name') ?? ''))
                }}
              >
                {edit.action === 'rename' ? (
                  <input
                    autoFocus
                    required
                    name="name"
                    maxLength={120}
                    defaultValue={key.friendly_name}
                    aria-label="패스키 이름"
                  />
                ) : (
                  <p>
                    이 패스키로는 더 이상 로그인할 수 없어요. 기기나 비밀번호 관리자에 저장된 사본은
                    남아요.
                  </p>
                )}
                <div className="key-actions">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setEdit(null)
                      setError('')
                    }}
                  >
                    취소
                  </button>
                  <button
                    disabled={busy}
                    className={edit.action === 'remove' ? 'remove-key' : 'primary'}
                  >
                    {edit.action === 'remove' ? '해제 확인' : '저장'}
                  </button>
                </div>
              </form>
            )}
          </li>
        ))}
      </ul>
      <button className="sync-now" onClick={onBack}>
        기록 관리로 돌아가기
      </button>
    </Dialog>
  )
}
